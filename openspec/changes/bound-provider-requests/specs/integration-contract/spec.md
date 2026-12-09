## ADDED Requirements

### Requirement: Pin configurable provider connections

GitLab, Lemmy, and Mastodon default connections MUST use the validated public-unicast DNS answers, and MUST validate each permitted redirect hop under their existing per-provider origin and credential policy. DNS and response reads MUST use the request cancellation deadline.

#### Scenario: A configurable provider gets a validated public address

- **WHEN** the provider resolves a permitted HTTPS host to validated addresses
- **THEN** the transport MUST connect using those addresses and retain the original TLS hostname

#### Scenario: DNS or a read is canceled

- **WHEN** the caller cancels during DNS resolution or a response read
- **THEN** the client MUST stop waiting for the work and MUST NOT proceed to a new hop

### Requirement: Bound fixed-provider response bodies

Chess.com, Lichess, LeetCode's GraphQL client, and Steam MUST bound requests and decoded response bodies, and their fixed-origin transports MUST reject redirects. A body exceeding the byte limit MUST be rejected without buffering the entire response.

#### Scenario: A streamed provider response exceeds the cap

- **WHEN** a provider returns a decoded response larger than the permitted byte budget
- **THEN** the client MUST cancel the body and report a classified widget failure
