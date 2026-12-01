-- Store the media item and audio controls currently shown to viewers.
ALTER TABLE broadcast_sessions ADD COLUMN on_air_asset_id TEXT;
ALTER TABLE broadcast_sessions ADD COLUMN on_air_audio_muted INTEGER NOT NULL DEFAULT 0;
ALTER TABLE broadcast_sessions ADD COLUMN live_audio_muted INTEGER NOT NULL DEFAULT 0;
