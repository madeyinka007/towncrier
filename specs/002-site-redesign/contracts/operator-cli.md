# Contract: Operator CLI (feature 002)

These extend `specs/001-news-publishing-site/contracts/operator-cli.md`. All scripts run as `npm run <name> -- [flags]` (names use the existing `noun:verb` style) through `tsx --conditions=react-server`, validate their flags with Zod, print a one-line summary, exit non-zero on error, and revalidate the affected cache tags.

## Changed

| Script                                                                           | New flags / front matter                                                                                           | Revalidates                                                                       |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `post:import`                                                                    | front matter `standfirst:` (≤ 300) and `lead_caption:` (≤ 250; requires `featured_image:`)                                   | `post:<id>`, `posts`, plus `topic:<id>`, `tag:<id>` and `author:<id>` of the post |
| `author:upsert`                                                                  | `--role "City reporter"`, `--joined 2019`                                                                          | `author:<id>`, `authors`, `posts`                                                 |
| `topic:upsert`                                                                   | `--key-story <post-slug>` (or `--key-story none`); the post must be published and in the topic                     | `topic:<id>`, `topics`                                                            |
| `post:publish`, `post:unpublish`, `post:archive`, `post:restore`, `post:feature` | none                                                                                                               | additionally `topic:<id>`, `tag:<id>` and `author:<id>` for the post              |
| `prune`                                                                          | also removes tips older than `TIP_RETENTION_DAYS`, expired or used `sign_in_tokens`, and expired `reader_sessions` | —                                                                                 |

## New

| Script                                                                | Purpose                                                                                                                                              |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings:set --community-category <slug\|none>`                      | Sets the Community block's category (FR-007). Revalidates `settings`.                                                                                |
| `tips:list [--status new\|read\|spam] [--author <slug>] [--limit 50]` | Lists tips: id, date, status, author, source, name, contact email and the first 120 characters of the message. `--full <id>` prints one tip in full. |
| `tips:mark <id…> --status read\|spam`                                 | Changes the status of one or more tips.                                                                                                              |
| `tips:delete <id…>`                                                   | Permanently deletes one or more tips.                                                                                                                |
| `readers:delete --email <email>`                                      | Deletes a reader account on request (the privacy-policy deletion route), the same as self-service deletion. Prints only "deleted" or "not found".    |
| `readers:stats`                                                       | Counts only: accounts, accounts created in the last 7 days, saved articles, follows. No personal data.                                               |

Reader accounts are never listed or exported in bulk (Principle VI: minimal data).
