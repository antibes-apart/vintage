CREATE TABLE IF NOT EXISTS dating_counts (brand TEXT PRIMARY KEY CHECK (brand IN ('Le Creuset','Cousances')), completed INTEGER NOT NULL DEFAULT 0 CHECK (completed >= 0));
