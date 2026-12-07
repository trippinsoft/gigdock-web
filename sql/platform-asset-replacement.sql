-- Storage upsert needs SELECT in addition to the existing INSERT and UPDATE.
CREATE POLICY "Users can read own asset metadata" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'assets' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Users can delete own assets" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'assets' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
