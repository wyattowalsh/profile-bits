## ADDED Requirements

### Requirement: Compact cards may carry bounded source context

The repository widget MUST retain selected metrics and MAY include its bounded public description and topics when available. The editorial widget MUST preserve title, URL and date and MAY show a bounded plain-text summary and source from the existing feed dump. Omitted metadata MUST NOT be replaced with fabricated values.

#### Scenario: Article metadata is available

- **WHEN** a feed article includes a summary and an HTTPS source URL
- **THEN** the editorial card MUST show only bounded text and the showcase MAY link to the validated source URL

### Requirement: A current contribution streak has a reference date

The contribution widget MUST calculate current streaks against an explicit UTC calendar date. A streak MUST end on that date or the immediately preceding day. When the last recorded day is older, the current streak MUST be zero and the historical longest streak remains available.

#### Scenario: A stale calendar is rendered at a later reference date

- **WHEN** the latest positive day precedes the reference date by more than one day
- **THEN** historical longest remains available and current MUST be zero
