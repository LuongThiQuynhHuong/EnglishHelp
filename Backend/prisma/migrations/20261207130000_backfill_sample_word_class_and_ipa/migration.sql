-- Backfill word class and IPA for the sample words of `npm run db:seed` (prisma/seed.ts), so a
-- database seeded before word classes existed does not show them blank.
--
-- Data-only and safe to run anywhere:
-- - rows are matched on word AND Vietnamese meaning, so a word you added yourself is not touched
--   unless it is identical to a sample word;
-- - only rows with both columns still empty are updated, so nothing a user entered is overwritten;
-- - on a clean install the table is empty and this updates nothing;
-- - updated_at is left alone: this is not a user edit.
-- Keep the values in step with SEED_WORDS in prisma/seed.ts.
UPDATE "vocabularies" AS v
SET "word_class" = s."word_class", "ipa" = s."ipa"
FROM (
  VALUES
    ('apple', 'quả táo', 'noun', '/ˈæp.əl/'),
    ('borrow', 'mượn, vay', 'verb', '/ˈbɒr.əʊ/'),
    ('curious', 'tò mò', 'adjective', '/ˈkjʊə.ri.əs/'),
    ('deadline', 'hạn chót', 'noun', '/ˈded.laɪn/'),
    ('environment', 'môi trường', 'noun', '/ɪnˈvaɪ.rən.mənt/'),
    ('frequently', 'thường xuyên', 'adverb', '/ˈfriː.kwənt.li/'),
    ('generous', 'hào phóng, rộng lượng', 'adjective', '/ˈdʒen.ər.əs/'),
    ('habit', 'thói quen', 'noun', '/ˈhæb.ɪt/'),
    ('improve', 'cải thiện', 'verb', '/ɪmˈpruːv/'),
    ('journey', 'chuyến đi, hành trình', 'noun', '/ˈdʒɜː.ni/'),
    ('look after', 'chăm sóc, trông nom', 'phrasal_verb', '/lʊk ˈɑːf.tər/'),
    ('bank', 'ngân hàng', 'noun', '/bæŋk/'),
    ('bank', 'bờ (sông, hồ)', 'noun', '/bæŋk/')
) AS s("word", "vietnamese_meaning", "word_class", "ipa")
WHERE v."word" = s."word"
  AND v."vietnamese_meaning" = s."vietnamese_meaning"
  AND v."word_class" IS NULL
  AND v."ipa" IS NULL;
