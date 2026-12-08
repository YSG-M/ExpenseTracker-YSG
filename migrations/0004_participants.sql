-- Participants of an entry (docs/features/participants.md). Names only, not users.
CREATE TABLE participants (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL UNIQUE,
  icon        TEXT    NOT NULL DEFAULT '',
  color       TEXT    NOT NULL DEFAULT '',
  sort        INTEGER NOT NULL DEFAULT 0,
  archived    INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);

CREATE TABLE transaction_participants (
  transaction_id  INTEGER NOT NULL REFERENCES transactions (id),
  participant_id  INTEGER NOT NULL REFERENCES participants (id),
  PRIMARY KEY (transaction_id, participant_id)
);
CREATE INDEX idx_tx_participants_person ON transaction_participants (participant_id);

-- The first participant in the list is pre-selected for new entries.
INSERT INTO participants (name, icon, color, sort, created_at) VALUES ('我', '🙂', '#007AFF', 1, 0);
