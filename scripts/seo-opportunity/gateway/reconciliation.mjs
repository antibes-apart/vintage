// Internal service fixture only. This is a consistency check, not authentication.
export async function ledgerDigest(rows) {
  const data = rows.map(({receipt,project,date,amount,claim,fingerprint}) =>
    [receipt,project,date,amount,claim ?? null,fingerprint ?? null]);
  data.sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(data)));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2,'0')).join('');
}

export async function coversBilling(proof, billing) {
  return proof?.source === 'synthetic-audit-v1' && proof.paidEnabled === false &&
    proof.accountComplete === true && proof.queryStable === true &&
    proof.month === billing.month && proof.asOf === billing.asOf &&
    proof.total === billing.total && proof.ledgerSha256 === await ledgerDigest(billing.rows);
}
