"""Private, immutable evidence for the optional numbered Cook route."""
from datetime import datetime, timedelta
from cook_dynamic_discovery import terms
from cook_keyword_ideas_offline import ESTIMATE_PER_SEED, RESEARCH_LOCALES, compile_reviewed_keyword_ideas
from cook_private_report import directory, valid
from cook_reviewed_seed_handoff import RUN, private_json, prepare_review
from cook_operator_command import REPO_ID, owner

CAP_MICRO_USD = 500_000


def folder(base, number):
    return f"{base}/round-{number}" if number else base


def claim_path(base, number):
    return (folder(base, number) if number and number > 1 else base) + "/claim.json"


def terminal(api, token, identity, reviewed):
    run = identity["run_id"]
    valid(RUN(run), "invalid prior run")
    path = "/actions/runs/" + run
    row = api(token, path)
    valid(str(row["id"]) == run and row["run_attempt"] == 1 and row["event"] == "issue_comment"
          and owner(row["actor"]) and owner(row["triggering_actor"])
          and row["repository"]["id"] == REPO_ID and row["head_branch"] == "main"
          and row["path"] == ".github/workflows/cook-regular-reviewed-research.yml"
          and row["head_sha"] == identity["workflow_commit"] and row["status"] == "completed"
          and row["conclusion"] == "success" and datetime.fromisoformat(row["updated_at"].replace("Z","+00:00")) <= reviewed, "prior research did not complete")
    page = api(token, path + "/attempts/1/jobs?per_page=30")
    jobs = page["jobs"]
    valid(page["total_count"] == len(jobs) == 2 and {j["name"] for j in jobs} == {"test","private_research"}
          and all(str(j["run_id"]) == run and j["run_attempt"] == 1 and j["head_sha"] == row["head_sha"]
                  and j["status"] == "completed" and j["conclusion"] == "success" for j in jobs),
          "prior paid job unverified")


def register(seen, questions, seeds, locales):
    valid(type(questions) is list and len(questions) == len(seeds) == len(locales), "missing review")
    for review, seed, locale in zip(questions, seeds, locales):
        valid(set(review) == {"intent","question","material_gain","distinct_approved"}
              and review["distinct_approved"] is True, "unreviewed additional question")
        for field in ("intent","question","material_gain"):
            value = review[field]
            valid(isinstance(value,str) and 8 <= len(value.strip()) <= 500 and len(terms(value)) >= 2,
                  "missing material rationale")
        for key in (("seed",locale,terms(seed)), ("intent",tuple(sorted(terms(review["intent"])))),
                    ("question",tuple(sorted(terms(review["question"]))))):
            valid(key not in seen, "duplicate research")
            seen.add(key)


def history(store, base, doc, here, token, api, seeds, locales, checkout, snapshot):
    """Follow pins back to each outcome, reservation and run-specific report."""
    seen, runs, total = set(), {here["run_id"]}, 0
    prior = doc["prior"]
    valid(type(prior) is list and len(prior) == doc["round"]-1, "missing previous rounds")
    for n, pin in enumerate(prior, 1):
        valid(set(pin) == {"run_id","commit","sha256"} and RUN(pin["run_id"]) and pin["run_id"] not in runs,
              "invalid predecessor")
        runs.add(pin["run_id"])
        identity = dict(here,run_id=pin["run_id"])
        root = folder(base,n)
        def pinned(path, commit, digest):
            data = private_json(store,path,commit,digest)
            # The newly reviewed plan must include the same append-only history.
            private_json(store,path,snapshot,digest)
            return data

        outcome = pinned(root+"/outcome.json",pin["commit"],pin["sha256"])
        valid(outcome["schema"] == "cook-regular-research-outcome/2" and outcome["status"] == "SETTLED"
              and outcome["cycle"] == doc["cycle"] and outcome["identity"] == identity
              and type(outcome["round"]) is int and outcome["round"] == n and outcome["account_wide_cap_verified"] is False, "unsettled prior round")
        terminal(api,token,identity,datetime.fromisoformat(doc["reviewed_at_utc"]))

        def linked(path, receipt):
            valid(receipt["file"] == path.split("/")[-1], "incorrect receipt path")
            return pinned(path,receipt["storage_commit"],receipt["sha256"])

        claim = linked(claim_path(base,n),outcome["claim"])
        old = pinned(root+"/plan.json",claim["plan_commit"],claim["plan_sha256"])
        valid(claim["schema"] == "cook-regular-research-claim/2" and type(claim["round"]) is int and claim["round"] == n
              and claim["status"] == "RESERVED" and claim["identity"] == identity
              and claim["source_identity"] == doc["source_identity"] and claim["cycle"] == doc["cycle"]
              and old["schema"] == "cook-regular-reviewed-plan/2" and type(old["round"]) is int and old["round"] == n
              and old["prior"] == prior[:n-1] and all(old[k] == doc[k] for k in
              ("cycle","runtime_commit","website_commit","deployment_run","source_identity","proposal_commit","proposal_sha256")),
              "wrong predecessor plan")
        selection = prepare_review(store,old["source_identity"],old["cycle"],
            (old["proposal_commit"],old["proposal_sha256"]),(old["review_commit"],old["review_sha256"]),
            datetime.fromisoformat(here["date_paris"]).date(),evidence_root=checkout,
            website_commit=old["website_commit"],round_no=n)
        valid(tuple(map(tuple,claim["locales"])) == selection.locales and
              compile_reviewed_keyword_ideas(tuple(claim["seeds"]),locales=selection.locales) == selection.offline
              and claim["reviewed_requests"] == len(selection.locales), "previous review mismatch")
        report = linked(directory(identity)+"/reviewed-keyword-ideas.json",outcome["report"])
        rows = report["research"]
        count = claim["planned_requests"]
        valid(report["identity"] == identity and report["cycle_id"] == doc["cycle"] and type(report["round"]) is int and report["round"] == n
              and report["request_id"] == doc["cycle"]+":run-"+identity["run_id"]
              and report["source_run"] == doc["source_identity"]["run_id"]
              and all(report[k] == old[k] for k in ("review_commit","review_sha256"))
              and report["currency"] == "USD" and report["publication_authorized"] is False
              and type(outcome["completed_requests"]) is type(claim["quote_micro_usd"]) is int
              and type(count) is int and 1 <= count <= 4 and count == len(rows) == outcome["completed_requests"]
              and claim["quote_micro_usd"] == count*ESTIMATE_PER_SEED <= old["max_cost_micro_usd"]
              and claim["prior_micro_usd"] == total and total+claim["quote_micro_usd"] <= CAP_MICRO_USD,
              "incorrect reservation")
        register(seen,old["questions"],claim["seeds"],[tuple(x) for x in claim["locales"]])
        for i,row in enumerate(rows):
            locale = (row["market"],row["language"])
            discovery=bool(selection.discovery_flags and selection.discovery_flags[i])
            valid((row.get("research_only") is True and row.get("evidence_owner")==selection.private_owner_urls[i]
                   and row["canonical"] is None) if discovery else
                  (row["canonical"]==selection.private_owner_urls[i] and "research_only" not in row
                   and "evidence_owner" not in row),"wrong prior discovery evidence scope")
            valid(type(row["cost_micro_usd"]) is int and 0 <= row["cost_micro_usd"] <= ESTIMATE_PER_SEED
                  and row["seed"] == claim["seeds"][i] and list(locale) == claim["locales"][i]
                  and row["location_code"] == RESEARCH_LOCALES[locale][1] and type(row["rows"]) is list,
                  "wrong paid task")
        actual = sum(row["cost_micro_usd"] for row in rows)
        total += actual
        ended = datetime.fromisoformat(outcome["settled_at_utc"])
        valid(ended.utcoffset() == timedelta(0) and ended <= datetime.fromisoformat(doc["reviewed_at_utc"])
              and type(outcome["actual_cost_micro_usd"]) is type(report["cost_micro_usd"]) is int
              and actual == outcome["actual_cost_micro_usd"] == report["cost_micro_usd"]
              and type(outcome["cycle_micro_usd"]) is int and outcome["cycle_micro_usd"] == total, "unverified prior cost or review time")
    register(seen,doc["questions"],seeds,locales)
    return total
