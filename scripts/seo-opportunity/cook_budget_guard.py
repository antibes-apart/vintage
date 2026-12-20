"""Fail-closed private Contents CAS for a single DataForSEO billing account.
No vendor transport or provider account configuration is performed here.
"""
import base64
import datetime as dt
import hashlib
import json
import re
from dataclasses import dataclass
from decimal import Decimal
from zoneinfo import ZoneInfo

UTC = dt.timezone.utc
PARIS = ZoneInfo("Europe/Paris")
CAP = 10_000_000
GLOBAL_DAILY = 300_000
PATH = "budget/account-monthly-v1.json"
MAX_BYTES = 500_000
MAX_PROOF_AGE = dt.timedelta(days=7)
HEX40 = re.compile(r"[0-9a-f]{40}", re.ASCII)
HEX64 = re.compile(r"[0-9a-f]{64}", re.ASCII)
KEY = re.compile(r"[A-Za-z0-9][A-Za-z0-9:_-]{0,100}", re.ASCII)
REPORT_PATH = re.compile(r"(?:reports/cook/\d{4}/\d{2}/\d{2}/run-[1-9][0-9]{0,19}/[a-z][a-z0-9-]{0,60}\.json|budget/provider-readbacks/[A-Za-z0-9][A-Za-z0-9_-]{0,95}\.json)", re.ASCII)
MONTH = re.compile(r"\d{4}-(0[1-9]|1[0-2])", re.ASCII)

class Blocked(ValueError):
    """No new provider request is authorized."""

def require(test, error):
    if not test:
        raise Blocked(error)

def integer(value, cap=None):
    return type(value) is int and value >= 0 and (cap is None or value <= cap)

def timestamp(value):
    out=dt.datetime.fromisoformat(value)
    require(out.utcoffset() is not None, "UTC timestamp required")
    return out.astimezone(UTC)

def utc_now(now):
    require(isinstance(now,dt.datetime) and now.utcoffset() is not None, "Clock is unspecified")
    return now.astimezone(UTC)

def month_window(now):
    local=utc_now(now).astimezone(PARIS)
    start=dt.datetime(local.year,local.month,1,tzinfo=PARIS)
    end=(start.replace(year=local.year+1,month=1) if local.month==12
         else start.replace(month=local.month+1))
    return start.strftime("%Y-%m"),start.astimezone(UTC),end.astimezone(UTC)

def evidence_path(month):
    require(isinstance(month,str) and MONTH.fullmatch(month), "Wrong Paris month identifier")
    return "budget/guards/"+month+"-guard.json"

def _encoded(doc):
    value=(json.dumps(doc,ensure_ascii=True,sort_keys=True,allow_nan=False)+"\n").encode()
    require(len(value)<=MAX_BYTES, "Private ledger exceeded size limit")
    return value

@dataclass(frozen=True)
class GuardProof:
    month:str
    prior_spend:int
    other_unsettled:int
    mode:str
    commit:str
    digest:str
    trial_balance_ceiling:int|None
    account_fingerprint:str|None=None

@dataclass(frozen=True)
class Lease:
    month:str
    cycle_id:str
    request_id:str
    ceiling_micro_usd:int
    commit:str

def _strict_object(raw):
    def pairs(xs):
        result={}
        for key,value in xs:
            require(key not in result,"Duplicate billing evidence key")
            result[key]=value
        return result
    def constant(_):
        raise Blocked("Unsupported billing evidence number")
    return json.loads(raw,object_pairs_hook=pairs,parse_constant=constant)

def _exclusive_cutover(store, value, month, baseline_through, verified, p, q):
    fp,commit,digest=(value[k] for k in ("account_fingerprint","cutover_commit","cutover_sha256"))
    require(isinstance(fp,str) and HEX64.fullmatch(fp) and isinstance(commit,str) and HEX40.fullmatch(commit)
            and isinstance(digest,str) and HEX64.fullmatch(digest),"Missing independent exclusive issuer cutover pin")
    path="budget/issuer/"+month+"-cutover.json"
    raw=store.read(path,commit)
    require(isinstance(raw,bytes) and len(raw)<=MAX_BYTES and hashlib.sha256(raw).hexdigest()==digest,
            "Incomplete exclusive issuer evidence")
    cutover=_strict_object(raw)
    expected={"schema","mode","month_paris","account_fingerprint","cutover_at_utc","verified_at_utc",
              "previous_credentials_revoked","new_credential_exclusive_to_cas_issuer","all_clients_either_disabled_or_cas",
              "outside_charges_disabled","independent_pending_bound_verified","independent_settled_baseline_verified",
              "prior_spend_micro_usd","other_unsettled_micro_usd"}
    require(isinstance(cutover,dict) and set(cutover)==expected and
            cutover["schema"]=="cook-dataforseo-exclusive-cutover/1" and cutover["mode"]=="owner_protected_exclusive_issuer"
            and cutover["month_paris"]==month and cutover["account_fingerprint"]==fp
            and all(cutover[k] is True for k in ("previous_credentials_revoked","new_credential_exclusive_to_cas_issuer",
                "all_clients_either_disabled_or_cas","outside_charges_disabled","independent_pending_bound_verified",
                "independent_settled_baseline_verified"))
            and integer(cutover["prior_spend_micro_usd"],CAP) and cutover["prior_spend_micro_usd"]==p
            and integer(cutover["other_unsettled_micro_usd"],CAP) and cutover["other_unsettled_micro_usd"]==q
            and timestamp(cutover["cutover_at_utc"])<=baseline_through
            and baseline_through<=timestamp(cutover["verified_at_utc"])<=verified,
            "Exclusive billing scope or pending exposure not independently verified")
    return fp

def load_proof(store,now,commit,digest):
    """Pinned proof must be commissioned independently; missing proof never passes."""
    require(isinstance(commit,str) and HEX40.fullmatch(commit) and
            isinstance(digest,str) and HEX64.fullmatch(digest),
            "No independent immutable account guard evidence")
    now=utc_now(now)
    month,start,end=month_window(now)
    path=evidence_path(month)
    body=store.read(path,commit)
    require(isinstance(body,bytes) and len(body)<=MAX_BYTES and hashlib.sha256(body).hexdigest()==digest,
            "Account evidence differs from independently pinned immutable record")
    value=_strict_object(body)
    base={"schema","mode","month_paris","verified_at_utc","baseline_utc_from","baseline_utc_through",
          "prior_spend_micro_usd","other_unsettled_micro_usd","auto_recharge_disabled",
          "account_wide_verified"}
    daily={"global_daily_limit_micro_usd","provider_setting_verified","utc_reset_verified"}
    trial={"maximum_trial_balance_micro_usd","trial_only_funding_verified","no_overdraft_verified",
           "no_topup_until_month_end_verified"}
    exclusive={"account_fingerprint","cutover_commit","cutover_sha256"}
    require(isinstance(value,dict) and ((value.get("mode")=="global_daily" and set(value)==base|daily)
           or (value.get("mode")=="trial_only" and set(value)==base|trial)
           or (value.get("mode")=="exclusive_cas" and set(value)==base|exclusive)),
           "Account guard proof schema rejected")
    p,q=value["prior_spend_micro_usd"],value["other_unsettled_micro_usd"]
    verified=timestamp(value["verified_at_utc"])
    baseline_from=timestamp(value["baseline_utc_from"])
    baseline_through=timestamp(value["baseline_utc_through"])
    floor=dt.datetime.combine(start.date(),dt.time.min,UTC)
    require(value["schema"]=="cook-dataforseo-account-guard/1" and value["month_paris"]==month
            and value["account_wide_verified"] is True and value["auto_recharge_disabled"] is True
            and floor==baseline_from and start<=baseline_through<=verified<=now
            and now-verified<=MAX_PROOF_AGE and now-baseline_through<=MAX_PROOF_AGE
            and integer(p,CAP) and integer(q,CAP),"Account evidence stale, incomplete or for wrong UTC boundary")
    if value["mode"]=="global_daily":
        require(type(value["global_daily_limit_micro_usd"]) is int and
                0<value["global_daily_limit_micro_usd"]<=GLOBAL_DAILY and
                value["provider_setting_verified"] is True and value["utc_reset_verified"] is True,
                "No verified account-wide UTC cap")
        # Count the entire UTC day containing the baseline (conservative), plus
        # any later UTC day that overlaps the Paris month.
        remaining=((end-dt.timedelta(microseconds=1)).date()-baseline_through.date()).days+1
        require(p+q+remaining*value["global_daily_limit_micro_usd"]<=CAP,
                "Pre-existing spend plus provider daily maximum exceeds Paris month ceiling")
    elif value["mode"]=="trial_only":
        ceiling=value["maximum_trial_balance_micro_usd"]
        require(integer(ceiling,CAP) and value["trial_only_funding_verified"] is True
                and value["no_overdraft_verified"] is True and
                value["no_topup_until_month_end_verified"] is True and p+q+ceiling<=CAP,
                "Verified trial-only funding bound missing or too high")
    fingerprint=_exclusive_cutover(store,value,month,baseline_through,verified,p,q) if value["mode"]=="exclusive_cas" else None
    return GuardProof(month,p,q,value["mode"],commit,digest,ceiling if value["mode"]=="trial_only" else None,fingerprint)

def _schema(value):
    require(isinstance(value,dict) and set(value)=={"schema","requests"}
            and value.get("schema")=="cook-dataforseo-ledger/1" and isinstance(value["requests"],dict),
            "Private ledger schema missing")
    cycles=set()
    for request,row in value["requests"].items():
        require(KEY.fullmatch(request) and isinstance(row,dict) and set(row)=={
            "cycle_id","month_paris","reserved_at_utc","ceiling_micro_usd","state","actual_micro_usd",
            "guard_commit","guard_sha256"},
            "Invalid private reservation entry")
        require(isinstance(row["cycle_id"],str) and KEY.fullmatch(row["cycle_id"]) and row["cycle_id"] not in cycles,
                "Duplicate cycles in the private ledger")
        cycles.add(row["cycle_id"])
        require(isinstance(row["month_paris"],str) and MONTH.fullmatch(row["month_paris"])
                and month_window(timestamp(row["reserved_at_utc"]))[0]==row["month_paris"]
                and integer(row["ceiling_micro_usd"],CAP) and row["ceiling_micro_usd"]>0
                and isinstance(row["guard_commit"],str) and HEX40.fullmatch(row["guard_commit"])
                and isinstance(row["guard_sha256"],str) and HEX64.fullmatch(row["guard_sha256"]),
                "Private reservation metadata invalid")
        state,actual=row["state"],row["actual_micro_usd"]
        require((state in {"RESERVED","UNCERTAIN"} and actual is None)
                or (state=="SETTLED" and integer(actual,row["ceiling_micro_usd"]))
                or (state=="OVER_ESTIMATE" and integer(actual) and actual>row["ceiling_micro_usd"]),
                "Private reservation state cannot be reconciled")
    return value

def _read(store):
    item=store.api("/contents/"+PATH+"?ref=main")
    old=item.get("sha")
    require(item.get("path")==PATH and item.get("type")=="file" and item.get("encoding")=="base64"
            and isinstance(old,str) and HEX40.fullmatch(old) and integer(item.get("size"),MAX_BYTES),
            "Existing private ledger metadata missing")
    body=base64.b64decode("".join(item["content"].split()),validate=True)
    require(len(body)==item["size"], "Private ledger bytes wrong")
    return old,_schema(json.loads(body))

def _cas(store,old,value):
    raw=_encoded(_schema(value))
    reply=store.api("/contents/"+PATH,{"sha":old,"branch":"main",
        "message":"Update private DataForSEO account budget",
        "content":base64.b64encode(raw).decode()},200)
    commit=reply["commit"]["sha"]
    require(isinstance(commit,str) and HEX40.fullmatch(commit) and store.read(PATH,commit)==raw,
            "Private CAS reservation not confirmed; no provider request")
    return commit

def authorize(store,now,cycle_id,request_id,ceiling_micro_usd,proof_commit,proof_digest,*,require_clear=False,account_fingerprint=None):
    """Return a lease only after exactly one immutable confirmed CAS write."""
    require(isinstance(cycle_id,str) and KEY.fullmatch(cycle_id)
            and isinstance(request_id,str) and KEY.fullmatch(request_id)
            and integer(ceiling_micro_usd,CAP) and ceiling_micro_usd>0,
            "Explicit stable cycle/request and positive cost bound required")
    now=utc_now(now)
    proof=load_proof(store,now,proof_commit,proof_digest)
    old,doc=_read(store)
    rows=doc["requests"]
    require(request_id not in rows and all(r["cycle_id"]!=cycle_id for r in rows.values()),
            "Duplicate reservation/cycle: never send a retry")
    require(not any(r["state"]=="OVER_ESTIMATE" for r in rows.values()),
            "Unreconciled over-estimate freezes the account")
    if proof.mode=="exclusive_cas":
        require(account_fingerprint==proof.account_fingerprint,"Exclusive issuer account binding failed")
    if require_clear or proof.mode=="exclusive_cas":
        require(not any(r["state"] in {"RESERVED","UNCERTAIN"} for r in rows.values()),
                "Previous uncertain or incomplete request freezes new paid batch")
    # Conservative: prior observed spend may already include some settled
    # entries. We intentionally count those again rather than assume overlap.
    used=proof.prior_spend+proof.other_unsettled+sum(
        r["ceiling_micro_usd"] if r["state"] in {"RESERVED","UNCERTAIN"}
        else r["actual_micro_usd"] if r["month_paris"]==proof.month else 0
        for r in rows.values())
    require(used+ceiling_micro_usd<=CAP, "Paris month budget exhausted")
    rows[request_id]={"cycle_id":cycle_id,"month_paris":proof.month,"reserved_at_utc":now.isoformat(),
                      "ceiling_micro_usd":ceiling_micro_usd,"state":"RESERVED","actual_micro_usd":None,
                      "guard_commit":proof.commit,"guard_sha256":proof.digest}
    return Lease(proof.month,cycle_id,request_id,ceiling_micro_usd,_cas(store,old,doc))

def reconcile(store,lease,actual_micro_usd):
    """Unknown cost stays fully reserved; overage persists and freezes new calls."""
    require(isinstance(lease,Lease), "Reservation lease required")
    require(actual_micro_usd is None or integer(actual_micro_usd), "Reported cost is unknown")
    old,doc=_read(store)
    row=doc["requests"].get(lease.request_id)
    require(row is not None and row["cycle_id"]==lease.cycle_id and row["month_paris"]==lease.month
            and row["ceiling_micro_usd"]==lease.ceiling_micro_usd, "Wrong reservation lease")
    if row["state"] in {"SETTLED","OVER_ESTIMATE"}:
        require(row["actual_micro_usd"]==actual_micro_usd,"Conflicting settlement")
        return row["state"]
    if actual_micro_usd is None:
        row["state"]="UNCERTAIN"
    else:
        row["actual_micro_usd"]=actual_micro_usd
        row["state"]="OVER_ESTIMATE" if actual_micro_usd>lease.ceiling_micro_usd else "SETTLED"
    _cas(store,old,doc)
    return row["state"]

def _read_receipt(store,receipt):
    require(isinstance(receipt,dict), "Private receipt is required")
    commit,digest,path=receipt.get("storage_commit"),receipt.get("sha256"),receipt.get("path")
    require(isinstance(path,str) and REPORT_PATH.fullmatch(path)
            and isinstance(commit,str) and HEX40.fullmatch(commit)
            and isinstance(digest,str) and HEX64.fullmatch(digest),
            "Private receipt path or immutable identity invalid")
    body=store.read(path,commit)
    require(isinstance(body,bytes) and len(body)<=MAX_BYTES and hashlib.sha256(body).hexdigest()==digest,
            "Private receipt is not exact")
    value=_strict_object(body)
    require(isinstance(value,dict), "Private receipt body schema invalid")
    return value

def balance_micro_usd(value):
    require(type(value) in (int,float,Decimal), "Provider balance is unavailable")
    raw=Decimal(str(value))
    require(raw.is_finite() and 0<=raw<=100_000 and len(raw.as_tuple().digits)<=32,"Provider balance cannot be reconciled")
    if raw==0:
        return 0
    require(raw>=Decimal("0.000001"),"Provider balance is not a whole micro-unit")
    n,d=raw.as_integer_ratio()
    micro,remainder=divmod(n*1_000_000,d)
    require(remainder==0,"Provider balance is not a whole micro-unit")
    return micro

def reserve_cycle(store,now_paris_aware,cycle,amount_micro,identity,provider_money_dict,provider_readback_receipt,*,require_clear=False):
    """Storage integration wrapper; the immutable guard and provider readback differ."""
    require(isinstance(identity,dict) and isinstance(provider_money_dict,dict),"Billing context missing")
    readback=_read_receipt(store,provider_readback_receipt)
    claimed_balance=balance_micro_usd(provider_money_dict.get("balance"))
    require(readback.get("schema")=="cook-dataforseo-money-readback/1"
            and readback.get("cycle_id")==cycle and
            integer(readback.get("balance_micro_usd")) and readback["balance_micro_usd"]==claimed_balance,
            "Provider balance readback is not tied to this cycle")
    now=utc_now(now_paris_aware)
    observed=timestamp(readback["observed_at_utc"])
    require(dt.timedelta(0)<=now-observed<=dt.timedelta(minutes=15)
            and integer(amount_micro,CAP) and 0<amount_micro<=claimed_balance,
            "Current provider balance is stale or insufficient")
    cm,dg=identity.get("guard_commit"),identity.get("guard_sha256")
    proof=load_proof(store,now,cm,dg)
    if proof.trial_balance_ceiling is not None:
        require(claimed_balance<=proof.trial_balance_ceiling, "Trial-only account funding changed")
    fp=provider_money_dict.get("account_fingerprint")
    if proof.mode=="exclusive_cas":
        require(fp==proof.account_fingerprint and readback.get("account_fingerprint")==fp,
                "Exclusive account id differs from fresh provider evidence")
    return authorize(store,now,cycle,identity.get("request_id"),amount_micro,cm,dg,require_clear=require_clear,account_fingerprint=fp)

def settle_cycle(store,now_paris_aware,cycle,reservation_token,actual_micro,private_dataforseo_report_receipt):
    require(isinstance(reservation_token,Lease) and reservation_token.cycle_id==cycle,
            "Settlement cycle or lease mismatch")
    utc_now(now_paris_aware)
    if actual_micro is not None:
        require(integer(actual_micro), "Unknown/invalid reported amount")
        report=_read_receipt(store,private_dataforseo_report_receipt)
        # Exact safe committed report supports both normal and above-estimate
        # settlements. If unavailable, call with None to leave full reserve.
        require(report.get("cycle_id")==cycle and report.get("request_id")==reservation_token.request_id
                and type(report.get("cost_micro_usd")) is int and report["cost_micro_usd"]==actual_micro,
                "Private cost receipt does not match the reservation")
    return reconcile(store,reservation_token,actual_micro)
