# 01 — HU-BE-01 spec refinement (open questions, one at a time)

Prompts by the developer, verbatim, in order.

## Prompt 1

Following the repository's harness, I'd like us to start refining HU-BE-01 by going through the card's questions.
Please send me one question at a time. I'll provide my answers, and once we're done, we can complete the intake.

## Prompt 2

TypeORM is already installed as the ORM we intend to use. Please verify whether it's already installed and configured. If everything is set up correctly, don't make any changes. Otherwise, configure it properly.

## Prompt 3

as proposed

## Prompt 4

Explain me this question

## Prompt 5

Let's go to the 3rd question

## Prompt 6

I'd already answered q2 in the file

## Prompt 7

Make sure to log this prompts in the ia folder.

Them move to the 3rd question

## Prompt 8

Data normalization and validation should happen during the CSV loading process, before inserting records into the database.

We should normalize values when it's safe to do so, validate all required fields and constraints, and reject invalid records rather than attempting to guess or silently fix corrupted data.

Rejected records should be included in the loading summary, along with their IDs and validation errors, so the source data can be corrected and reprocessed.

The database should also enforce the same integrity rules through constraints as a final safeguard.

## Prompt 9

As proposed. Use CHAR(12) with a CHECK constraint enforcing exactly 12 numeric digits, along with a unique index.

A UPC is an identifier, not a numeric value. Preserving leading zeros and enforcing data integrity are more important than following the PDF's numeric type recommendation literally.

## Prompt 10

As proposed, with one change:

Keep the staging table (product_import_rows) to preserve every source row, its original raw data, processing status, and rejection reason. This provides traceability and makes troubleshooting and auditing easier.

Reject ID 117 instead of loading it with a warning. UpdatedDate must be greater than or equal to DateAdded. If UpdatedDate is earlier than DateAdded, the record should be rejected.

Keep the database constraints as the final safeguard, and only apply safe normalizations that don't alter the meaning of the data.

## Prompt 11

As proposed.

Use UpcCode as the natural key and store the original CSV Id as source_id without a unique constraint.

Identical duplicate rows should collapse into a single product. When multiple rows share the same UPC but contain different data, the first occurrence in file order should win, and subsequent occurrences should be rejected and reported as duplicate UPCs.

The loader should be idempotent, using an upsert based on UpcCode, so repeated executions don't create duplicate products.

Existing records should not be arbitrarily overwritten during subsequent loads.

## Prompt 12

If a UPC already exists in the database, leave the existing record untouched, even if the CSV contains different data.

The loader should be idempotent and should not modify existing records during subsequent executions. Any future catalog corrections or updates should be handled through an explicit update process rather than automatically overwriting existing data during imports.

## Prompt 13

As proposed.

Use the code as the initial name for both Categories and SubCategories, keeping the name column nullable.

We shouldn't invent names or infer business terminology from codes alone. This approach ensures the API always has a usable name while allowing us to replace it with the actual business-provided name later without requiring a database schema migration.

## Prompt 14

As proposed.

For the initial password source, use environment variables stored in .env, with the required variables documented in .env.example. Never commit actual credentials or store passwords in plaintext in the database.

Use bcrypt to hash passwords before storing them.

For re-runs, only create users that don't already exist. Existing users and their passwords must remain untouched. Password resets should be handled through an explicit process, not automatically by the seed.

## Prompt 15

Yes, go ahead with step 2.

For warnings=N, keep the field.

Even though ID 117 will now be rejected instead of generating a warning, keeping the field is useful for reporting other non-blocking validation issues that may be introduced in the future.

Please make the following updates:
1. ID 117: Change BR-DATE-001 to reject records where updated_date is earlier than date_added. Remove the warning behavior.
2. Warnings: Keep warnings=N in AC4 and the CLI summary.
3. Upsert: Replace the upsert behavior with INSERT ... ON CONFLICT (upc_code) DO NOTHING. Existing products must never be overwritten.
4. Users: Add the .env password variables to the implementation plan, document them in .env.example and the README environment variables table. Only create missing users; never modify existing users or passwords.
5. Products table: Add a database CHECK constraint enforcing updated_date >= date_added.
Do not change the decisions recorded in the Answer fields.

Once the plan is updated, I'll review it before accepting the spec and running the intake.

## Prompt 16

Please complete Q-3 through Q-7 in the spec first, making sure all answers are properly recorded and no questions remain pending.

Once that's done, proceed with creating the feature branch using git switch -c feature/HU-BE-01-initial-load, since the standard branch command is blocked by the uncommitted spec changes.

Then run make spec-intake and verify that the generated tasks and spec are correctly registered.

Please don't use --no-verify or bypass any other harness protections.

## Prompt 17

Yes, commit it with that message

## Prompt 18

Activate F11 and start building it

## Prompt 19

Continue with the next step

## Prompt 20

Continue with F12

## Prompt 21

Continue with the F13
