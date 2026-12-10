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

### Requirement: Stop waiting for expired provider work

RSS and HTML scrapes MUST apply their request deadline to DNS, response headers, and response reads. RSS retries MUST observe caller cancellation. The LeetCode HTML fallback MUST inherit the caller signal. WakaTime DNS MUST have a finite deadline even without an explicit caller signal. Discarded HTTP, RSS, and HTML response bodies MUST be canceled.

#### Scenario: A provider operation is still pending at cancellation

- **WHEN** the provider DNS resolver, header request, or retry delay remains pending after the applicable deadline or caller cancellation
- **THEN** the client MUST stop waiting and MUST NOT proceed with another request under the expired signal

#### Scenario: An abandoned header request returns a response

- **WHEN** a provider transport returns a response after its caller has stopped waiting on the request deadline or cancellation
- **THEN** the client MUST cancel that response body without delaying the original cancellation or resuming the request
