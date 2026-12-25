-- CreateEnum
CREATE TYPE "JLPTLevel" AS ENUM ('N5', 'N4', 'N3', 'N2', 'N1');

-- CreateEnum
CREATE TYPE "WordType" AS ENUM ('Noun', 'Verb', 'IAdjective', 'NaAdjective', 'Adverb', 'Kanji', 'Grammar', 'Other');

-- CreateEnum
CREATE TYPE "CardStatus" AS ENUM ('New', 'Learning', 'Review', 'Mastered');

-- CreateEnum
CREATE TYPE "StudyDomain" AS ENUM ('VOCAB', 'KANJI');

-- CreateEnum
CREATE TYPE "StudyMode" AS ENUM ('Flashcard', 'Learn', 'Test', 'Match', 'Write', 'Listen', 'KanjiFlashcard', 'KanjiQuiz', 'GeminiQuiz');

-- CreateEnum
CREATE TYPE "LearningItemType" AS ENUM ('CARD', 'KANJI', 'COMPOUND');

-- CreateEnum
CREATE TYPE "MistakeStatus" AS ENUM ('ACTIVE', 'MASTERED');

-- CreateTable
CREATE TABLE "app_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "theme" TEXT NOT NULL DEFAULT 'system',
    "font_size" TEXT NOT NULL DEFAULT 'md',
    "japanese_font" TEXT NOT NULL DEFAULT 'noto',
    "daily_card_target" INTEGER NOT NULL DEFAULT 20,
    "daily_time_target" INTEGER NOT NULL DEFAULT 15,
    "current_streak" INTEGER NOT NULL DEFAULT 0,
    "longest_streak" INTEGER NOT NULL DEFAULT 0,
    "last_study_date" TEXT,
    "auto_play_audio" BOOLEAN NOT NULL DEFAULT true,
    "tts_rate" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "tts_voice" TEXT NOT NULL DEFAULT '',
    "keyboard_shortcuts" BOOLEAN NOT NULL DEFAULT true,
    "requeue_hard_enabled" BOOLEAN NOT NULL DEFAULT true,
    "custom_shortcuts" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_stats" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "cards_studied" INTEGER NOT NULL DEFAULT 0,
    "vocab_studied" INTEGER NOT NULL DEFAULT 0,
    "kanji_studied" INTEGER NOT NULL DEFAULT 0,
    "cards_correct" INTEGER NOT NULL DEFAULT 0,
    "cards_incorrect" INTEGER NOT NULL DEFAULT 0,
    "time_spent" INTEGER NOT NULL DEFAULT 0,
    "new_cards_seen" INTEGER NOT NULL DEFAULT 0,
    "review_cards" INTEGER NOT NULL DEFAULT 0,
    "streak" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "study_sessions" (
    "id" TEXT NOT NULL,
    "domain" "StudyDomain" NOT NULL DEFAULT 'VOCAB',
    "mode" "StudyMode" NOT NULL,
    "study_set_id" TEXT,
    "lesson_id" TEXT,
    "quiz_set_id" TEXT,
    "scope_label" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),
    "duration" INTEGER NOT NULL DEFAULT 0,
    "total_cards" INTEGER NOT NULL DEFAULT 0,
    "correct_cards" INTEGER NOT NULL DEFAULT 0,
    "incorrect_cards" INTEGER NOT NULL DEFAULT 0,
    "score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "study_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "folders" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "parent_id" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "folders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "study_sets" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "source_language" TEXT NOT NULL DEFAULT 'ja',
    "target_language" TEXT NOT NULL DEFAULT 'vi',
    "folder_id" TEXT,
    "card_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "study_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cards" (
    "id" TEXT NOT NULL,
    "study_set_id" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "reading" TEXT NOT NULL,
    "definition" TEXT NOT NULL,
    "example" TEXT,
    "example_translation" TEXT,
    "image_url" TEXT,
    "audio_url" TEXT,
    "note" TEXT,
    "jlpt_level" "JLPTLevel",
    "word_type" "WordType",
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tags" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#3B82F6',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "card_tags" (
    "card_id" TEXT NOT NULL,
    "tag_id" TEXT NOT NULL,

    CONSTRAINT "card_tags_pkey" PRIMARY KEY ("card_id","tag_id")
);

-- CreateTable
CREATE TABLE "lesson_folders" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parent_id" TEXT,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lesson_folders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "jlpt_level" TEXT,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "folder_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_kanjis" (
    "lesson_id" TEXT NOT NULL,
    "kanji_id" TEXT NOT NULL,
    "order_index" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "lesson_kanjis_pkey" PRIMARY KEY ("lesson_id","kanji_id")
);

-- CreateTable
CREATE TABLE "kanjis" (
    "id" TEXT NOT NULL,
    "character" TEXT NOT NULL,
    "han_viet" TEXT NOT NULL,
    "meaning_vi" TEXT NOT NULL,
    "mnemonic" TEXT NOT NULL,
    "jlpt_level" TEXT,
    "similar_kanjis" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_learned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kanjis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "radicals" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "name_vi" TEXT NOT NULL,
    "meaning_vi" TEXT NOT NULL,
    "variant_of_id" TEXT,

    CONSTRAINT "radicals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kanji_radicals" (
    "kanji_id" TEXT NOT NULL,
    "radical_id" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "kanji_radicals_pkey" PRIMARY KEY ("kanji_id","radical_id")
);

-- CreateTable
CREATE TABLE "topics" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kanji_topics" (
    "kanji_id" TEXT NOT NULL,
    "topic_id" TEXT NOT NULL,

    CONSTRAINT "kanji_topics_pkey" PRIMARY KEY ("kanji_id","topic_id")
);

-- CreateTable
CREATE TABLE "compounds" (
    "id" TEXT NOT NULL,
    "word" TEXT NOT NULL,
    "han_viet" TEXT NOT NULL,
    "meaning_vi" TEXT NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compound_kanjis" (
    "compound_id" TEXT NOT NULL,
    "kanji_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "compound_kanjis_pkey" PRIMARY KEY ("compound_id","kanji_id","position")
);

-- CreateTable
CREATE TABLE "quiz_sets" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "lesson_id" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quiz_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_questions" (
    "id" TEXT NOT NULL,
    "quiz_set_id" TEXT NOT NULL,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "prompt" TEXT NOT NULL,
    "hint" TEXT,
    "options" JSONB NOT NULL,
    "target_kanji_char" TEXT,
    "target_compound_word" TEXT,
    "target_kanji_id" TEXT,
    "target_compound_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "srs_progress" (
    "id" TEXT NOT NULL,
    "item_type" "LearningItemType" NOT NULL,
    "card_id" TEXT,
    "kanji_id" TEXT,
    "compound_id" TEXT,
    "status" "CardStatus" NOT NULL DEFAULT 'New',
    "ease" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    "interval_days" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "repetitions" INTEGER NOT NULL DEFAULT 0,
    "lapses" INTEGER NOT NULL DEFAULT 0,
    "correct_count" INTEGER NOT NULL DEFAULT 0,
    "incorrect_count" INTEGER NOT NULL DEFAULT 0,
    "due_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "srs_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mistake_bank" (
    "id" TEXT NOT NULL,
    "item_type" "LearningItemType" NOT NULL,
    "card_id" TEXT,
    "kanji_id" TEXT,
    "compound_id" TEXT,
    "wrong_count" INTEGER NOT NULL DEFAULT 1,
    "last_wrong_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "MistakeStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mistake_bank_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "daily_stats_date_key" ON "daily_stats"("date");

-- CreateIndex
CREATE INDEX "study_sessions_domain_created_at_idx" ON "study_sessions"("domain", "created_at");

-- CreateIndex
CREATE INDEX "study_sessions_mode_idx" ON "study_sessions"("mode");

-- CreateIndex
CREATE INDEX "study_sessions_study_set_id_idx" ON "study_sessions"("study_set_id");

-- CreateIndex
CREATE INDEX "study_sessions_lesson_id_idx" ON "study_sessions"("lesson_id");

-- CreateIndex
CREATE INDEX "study_sessions_quiz_set_id_idx" ON "study_sessions"("quiz_set_id");

-- CreateIndex
CREATE INDEX "study_sessions_created_at_idx" ON "study_sessions"("created_at");

-- CreateIndex
CREATE INDEX "folders_parent_id_idx" ON "folders"("parent_id");

-- CreateIndex
CREATE INDEX "study_sets_folder_id_idx" ON "study_sets"("folder_id");

-- CreateIndex
CREATE INDEX "cards_study_set_id_idx" ON "cards"("study_set_id");

-- CreateIndex
CREATE INDEX "cards_jlpt_level_idx" ON "cards"("jlpt_level");

-- CreateIndex
CREATE INDEX "cards_word_type_idx" ON "cards"("word_type");

-- CreateIndex
CREATE UNIQUE INDEX "tags_name_key" ON "tags"("name");

-- CreateIndex
CREATE INDEX "card_tags_card_id_idx" ON "card_tags"("card_id");

-- CreateIndex
CREATE INDEX "card_tags_tag_id_idx" ON "card_tags"("tag_id");

-- CreateIndex
CREATE INDEX "lesson_folders_parent_id_order_index_idx" ON "lesson_folders"("parent_id", "order_index");

-- CreateIndex
CREATE UNIQUE INDEX "lessons_code_key" ON "lessons"("code");

-- CreateIndex
CREATE INDEX "lessons_order_index_idx" ON "lessons"("order_index");

-- CreateIndex
CREATE INDEX "lessons_folder_id_order_index_idx" ON "lessons"("folder_id", "order_index");

-- CreateIndex
CREATE INDEX "lesson_kanjis_kanji_id_idx" ON "lesson_kanjis"("kanji_id");

-- CreateIndex
CREATE UNIQUE INDEX "kanjis_character_key" ON "kanjis"("character");

-- CreateIndex
CREATE INDEX "kanjis_is_learned_idx" ON "kanjis"("is_learned");

-- CreateIndex
CREATE UNIQUE INDEX "radicals_symbol_key" ON "radicals"("symbol");

-- CreateIndex
CREATE INDEX "radicals_variant_of_id_idx" ON "radicals"("variant_of_id");

-- CreateIndex
CREATE INDEX "kanji_radicals_radical_id_idx" ON "kanji_radicals"("radical_id");

-- CreateIndex
CREATE UNIQUE INDEX "topics_name_key" ON "topics"("name");

-- CreateIndex
CREATE INDEX "kanji_topics_topic_id_idx" ON "kanji_topics"("topic_id");

-- CreateIndex
CREATE UNIQUE INDEX "compounds_word_key" ON "compounds"("word");

-- CreateIndex
CREATE INDEX "compound_kanjis_kanji_id_idx" ON "compound_kanjis"("kanji_id");

-- CreateIndex
CREATE INDEX "quiz_sets_lesson_id_idx" ON "quiz_sets"("lesson_id");

-- CreateIndex
CREATE INDEX "quiz_questions_quiz_set_id_order_index_idx" ON "quiz_questions"("quiz_set_id", "order_index");

-- CreateIndex
CREATE INDEX "quiz_questions_target_kanji_id_idx" ON "quiz_questions"("target_kanji_id");

-- CreateIndex
CREATE INDEX "quiz_questions_target_compound_id_idx" ON "quiz_questions"("target_compound_id");

-- CreateIndex
CREATE UNIQUE INDEX "srs_progress_card_id_key" ON "srs_progress"("card_id");

-- CreateIndex
CREATE UNIQUE INDEX "srs_progress_kanji_id_key" ON "srs_progress"("kanji_id");

-- CreateIndex
CREATE UNIQUE INDEX "srs_progress_compound_id_key" ON "srs_progress"("compound_id");

-- CreateIndex
CREATE INDEX "srs_progress_item_type_due_at_idx" ON "srs_progress"("item_type", "due_at");

-- CreateIndex
CREATE INDEX "srs_progress_item_type_status_idx" ON "srs_progress"("item_type", "status");

-- CreateIndex
CREATE INDEX "srs_progress_due_at_idx" ON "srs_progress"("due_at");

-- CreateIndex
CREATE INDEX "srs_progress_status_idx" ON "srs_progress"("status");

-- CreateIndex
CREATE UNIQUE INDEX "mistake_bank_card_id_key" ON "mistake_bank"("card_id");

-- CreateIndex
CREATE UNIQUE INDEX "mistake_bank_kanji_id_key" ON "mistake_bank"("kanji_id");

-- CreateIndex
CREATE UNIQUE INDEX "mistake_bank_compound_id_key" ON "mistake_bank"("compound_id");

-- CreateIndex
CREATE INDEX "mistake_bank_item_type_status_wrong_count_idx" ON "mistake_bank"("item_type", "status", "wrong_count");

-- CreateIndex
CREATE INDEX "mistake_bank_status_wrong_count_idx" ON "mistake_bank"("status", "wrong_count");

-- CreateIndex
CREATE INDEX "mistake_bank_status_last_wrong_at_idx" ON "mistake_bank"("status", "last_wrong_at");

-- AddForeignKey
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_study_set_id_fkey" FOREIGN KEY ("study_set_id") REFERENCES "study_sets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_quiz_set_id_fkey" FOREIGN KEY ("quiz_set_id") REFERENCES "quiz_sets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folders" ADD CONSTRAINT "folders_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_sets" ADD CONSTRAINT "study_sets_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cards" ADD CONSTRAINT "cards_study_set_id_fkey" FOREIGN KEY ("study_set_id") REFERENCES "study_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "card_tags" ADD CONSTRAINT "card_tags_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "card_tags" ADD CONSTRAINT "card_tags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_folders" ADD CONSTRAINT "lesson_folders_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "lesson_folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "lesson_folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_kanjis" ADD CONSTRAINT "lesson_kanjis_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_kanjis" ADD CONSTRAINT "lesson_kanjis_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radicals" ADD CONSTRAINT "radicals_variant_of_id_fkey" FOREIGN KEY ("variant_of_id") REFERENCES "radicals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kanji_radicals" ADD CONSTRAINT "kanji_radicals_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kanji_radicals" ADD CONSTRAINT "kanji_radicals_radical_id_fkey" FOREIGN KEY ("radical_id") REFERENCES "radicals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kanji_topics" ADD CONSTRAINT "kanji_topics_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kanji_topics" ADD CONSTRAINT "kanji_topics_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compound_kanjis" ADD CONSTRAINT "compound_kanjis_compound_id_fkey" FOREIGN KEY ("compound_id") REFERENCES "compounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compound_kanjis" ADD CONSTRAINT "compound_kanjis_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_sets" ADD CONSTRAINT "quiz_sets_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_quiz_set_id_fkey" FOREIGN KEY ("quiz_set_id") REFERENCES "quiz_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_target_kanji_id_fkey" FOREIGN KEY ("target_kanji_id") REFERENCES "kanjis"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_target_compound_id_fkey" FOREIGN KEY ("target_compound_id") REFERENCES "compounds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "srs_progress" ADD CONSTRAINT "srs_progress_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "srs_progress" ADD CONSTRAINT "srs_progress_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "srs_progress" ADD CONSTRAINT "srs_progress_compound_id_fkey" FOREIGN KEY ("compound_id") REFERENCES "compounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mistake_bank" ADD CONSTRAINT "mistake_bank_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mistake_bank" ADD CONSTRAINT "mistake_bank_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mistake_bank" ADD CONSTRAINT "mistake_bank_compound_id_fkey" FOREIGN KEY ("compound_id") REFERENCES "compounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Custom Partial Unique Indexes for lesson_folders (case-insensitive trimmed sibling uniqueness)
CREATE UNIQUE INDEX "lesson_folders_root_name_ci_key"
  ON "lesson_folders" (LOWER(BTRIM("name")))
  WHERE "parent_id" IS NULL;

CREATE UNIQUE INDEX "lesson_folders_parent_name_ci_key"
  ON "lesson_folders" ("parent_id", LOWER(BTRIM("name")))
  WHERE "parent_id" IS NOT NULL;

