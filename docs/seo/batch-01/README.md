# Batch 01 — Step 04: read-only repository adapters

This is plumbing, not a publication or data-import job. `project(lots, reviews, registry)` takes the owner's local normalized archive review input and independently confirmed object/stock identities. Typical input now is JSONL loaded by the downstream caller, with `lot_id`, `source_ref`, `brand`, `category`, `units.physical_objects[].id`, `gallery`, and `publication:"private-only"`. Only lot/object identities and publication flag are consumed. No raw text, name, URL or media from the archive is copied to either downstream contract. No preview specimen is minted just from an archive listing or a physical-object placeholder.

## Source contracts inspected (GitHub default branches, read-only)

- `antibes-apart/identify-agent/src/observations/contract.ts` (blob `48d8be5e`): `schema_version:"1"`, at most 12 strict observations, explicit mark/component, units, typed property, extent, positive finite values, and certainty. Inputs created here are `FIXTURE` for offline tests only, not visitor submissions or claims.
- `antibes-apart/identify-agent/migrations/0002_evidence_schema.sql` (`a3da54c3`): separate evidence source, page, atomic claim, claim links. `documentaryRefs` joins reviewed claim IDs to already `EXPERT_VALIDATED` rows in a read-only export and returns IDs only. AI-extracted text and stronger-looking confidence numbers never auto-promote.
- `antibes-apart/identify-agent/src/objects/archive-record.ts` (`fab5da45`), `src/objects/seo.ts` (`a3ce453f`) and `migrations/0007_archive_records.sql` (`4c0a1fda`): existing owner studio archive workflow deliberately uses a different, curated `ArchiveRecord` with bilingual fields, approved assets, publish state and stored slug. This adapter does not generate those records, use the owner's listing keys, or call any publication flow.
- `antibes-apart/vintage/build-archive.js` (`d9d42d2c`): real public `archive/<slug>/info.json` validator, scoped published asset keys, and owner content. Not a raw marketplace import target.
- `antibes-apart/vintage/scripts/pseo/engine.cjs` (`f77e23d7`) and `gates.cjs` (`b234e4b1`): `CC-PSEO/1`, private preview inputs, exact maker/specimen IDs and gates. Integration is tested offline through the existing build in local vintage checkout `5e30446`; no production batch build invoked.

## Mapping

Reviewed ledger row: `{objectId,vintageId?,sourceRef,status:"reviewed-direct-observation",marks:[{id,text,surface}],measurements:[{id,axis,component,unit,value,approximate}]}`. The actual physical object and explicit owned-listing link must match the independent trusted registry `[{id:"vintage:selection:foo",objectId,makerId,label}]`. The registry is gate evidence supplied by workflow reviewers, not an algorithmic duplicate or rights proof.

- Explicit typed axes only. `length-including-handles` becomes Identify Agent `LENGTH` with `including_handles`; `body-length` uses `excluding_handles`. Rim, lid seat and usable depth remain separate in the Vintage preview. A marker like "26" is a marking, never a measurement. Inches/mm convert to cm only for supported Vintage measurement kinds. Identify Agent receives the original normalized unit and extent for its own conversion.
- Identify Agent represents a bottom/base marking as component `body`; exact mark surface remains in the Version 1 Vintage specimen and original independent review ledger. A documentary link is not a measurement.
- This module exports no prices, offers, availability, public media, sitemap or publication writes. It never writes to SQLite, D1, stock or GitHub.
- Without reviewed evidence and a matching known vintage identity, no Vintage specimens are admitted. A synthetic success with two fixture lots checks compatibility only, not sizing or publication approval for real inventory.

Run `node --test docs/seo/batch-01/adapter.test.cjs tests/pseo-existing-guides.test.js` from the Vintage repo root. No npm install or network needed; Identify Agent runtime/Zod was not invoked because the pinned Node test only checks the published input contract and Vintage build.
