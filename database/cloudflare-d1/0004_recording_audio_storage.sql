-- Store the separate mixed-audio recording in GOZIE LIVE's private R2 bucket.
ALTER TABLE recordings ADD COLUMN audio_object_key TEXT;
