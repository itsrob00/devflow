# Feature flow

Steps 1 to 3 end at the one stop. Steps 4 to 7 run without waiting. Everything this flow writes for people, such as the plan, commit messages and the pull request body, follows `write`.

1. **Understand.** `understand`. Keep its three or four lines for the plan.
2. **Decide.** `decide`. For a decision that needs a runnable answer, `prototype`. For one that waits on docs or an API fact, `research` in the background.
3. **Plan.** When the change adds types or crosses a module boundary, `shape` first. Then `plan`: it says whether the work fits one session or needs tickets. Show the plan and wait for the user's go. Save `tickets=` with the spec's issue, or nothing when the tickets are files in the flow's folder.
4. **Build.** Branch unless you are already off the default branch, and save `branch=`. Then `build`: direct when the plan has no tickets, delegated with the subagent settings from `devflow settings` when it does. No pull request per ticket. After each merged ticket, print the progress from the ticket files, not from memory:

   ```
   <job> · 3 of 7 done · building 4, 5 · 6 blocked by 4 · 7 parked: <question>
   ```

5. **Review.** `review` on the whole branch against the plan, then `check` on the diff since the branch point. Then `challenge`, by the adversarial review setting: always, never, or when the diff touches auth, permissions, payments, data migration or deletion, concurrency, or a public API.
6. **Prove.** `prove`, once for the whole job. With no running surface, it is one line.
7. **Ship.** `ship`: one pull request. Save `pr=`.
