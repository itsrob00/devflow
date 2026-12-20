# Approve an intent in any words

From 1.3.7 to 1.3.8 only a reply of exactly `go` approved an intent, because the per-message hook compared the message to that word. Rob found it unnatural to need one word: "yes, build it" or "looks good" were read as corrections.

From 1.3.9 the intent ends with "Reply Build to build it.", but any approving reply works. The hook can't understand words, so the agent decides. When the user answers a shown intent, the per-message hook marks the conversation as answered and tells the agent to run `devflow approve` if the answer approves it, or to show a revised intent if it doesn't. The guard approves the conversation and its flow when it sees `devflow approve`, and refuses that command unless the user has answered since the last intent. So the agent can't approve its own intent in the turn it shows it, and the stop still costs a turn.

The cost: whether an answer approves is the agent's judgement. A correction it misreads as approval lets it build, where before only the exact word did.
