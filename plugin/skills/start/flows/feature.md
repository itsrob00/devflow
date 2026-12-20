# Feature flow

Steps 1 to 4 end at the one stop. Steps 5 to 9 run without waiting.

Everything this flow writes for people, such as the plan, commit messages and the pull request body, follows `write`.

1. **Understand.** `understand`. Keep its three or four lines for the plan.
2. **Decide.** `decide`. When a decision needs a runnable answer, `prototype`. When it waits on docs or an API fact, `research` in the background.
3. **Shape.** `shape`, when the change adds types or crosses a module boundary. Otherwise skip it.
4. **Plan.** `plan`. It says whether the work fits one session or needs tickets. Show the plan, with the ticket list when there is one, and wait for the user's go. Save `tickets=` with the spec's issue, or nothing when the tickets are files in the flow's folder.
5. **Build.** Create a branch for the feature unless you are already on one that isn't the default branch, and save it with `branch=`. Then `build`: on its direct path when the plan has no tickets, and on its delegated path, with the subagent settings from `devflow settings`, when it does. With tickets:
   - No pull request per ticket. The whole job goes up as one.
   - After each merged ticket, print the list from the tickets themselves, not from memory:

     ```
     <job> · 3 of 7 done
     ✓ 1. <ticket>
     ✓ 2. <ticket>
     ✓ 3. <ticket>   (just merged)
     → 4. <ticket>   (building)
     → 5. <ticket>   (building)
       6. <ticket>   (blocked by 4)
     ? 7. <ticket>   (parked: <question>)
     ```

   - A later session continues here: `devflow flow show <id>` names the tickets that are ready.
6. **Review.** `review`, on the whole branch against the plan.
7. **Check.** `check` on the diff since the branch point. Then `challenge`, by the adversarial review setting: always, never, or with risky changes only when the diff touches auth, permissions, payments, data migration or deletion, concurrency, or a public API.
8. **Prove.** `prove`, once for the whole job.
9. **Ship.** `ship`: one pull request. Save `pr=`.
