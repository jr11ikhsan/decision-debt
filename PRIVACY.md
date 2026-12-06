# Decision Debt — Privacy Policy

Last updated: 7 December 2026. Developer: Muhammad Ikhsan (ichanjr4@gmail.com).

Decision Debt is a Forge app for Jira, Confluence, and Teamwork Graph. It
helps teams find decisions that have gone stale.

## What the app stores

When you track a decision, the app stores, in Atlassian Forge storage
scoped to your site:

- the decision record: title, Confluence page reference, linked Jira issue
  keys, decision date, and review status;
- the Atlassian account IDs of the decision owner and of any reviewer the
  app suggests;
- the computed staleness score and the list of signals that produced it
  (for example, an issue was reopened, a due date moved, or no review
  happened for a while).

Records are kept until you delete the decision in the app or uninstall
the app.

## What the app reads

The app reads Jira issues, Confluence pages, and Teamwork Graph
connections — only through the scopes you grant when you install it, and
only to compute staleness scores and suggest a reviewer. It does not read
anything outside those scopes.

## What the app does not do

- No data leaves Atlassian Forge storage to any third party.
- No data is sold, shared, or used for advertising.
- No analytics or telemetry are collected by the app.

## Deletion

Delete a decision in the app to remove its record. Uninstalling the app
removes the app's stored data as handled by Atlassian on uninstall.

## Contact

Questions about this policy: ichanjr4@gmail.com.
