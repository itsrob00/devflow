# Bug flow

Everything this flow writes for people, such as the plan, commit messages and the pull request body, follows `write`.

1. **Diagnose.** `diagnose`, phases 1 to 4: the loop that goes red, the minimal repro, the cause proven by a run. For a regression, or code that looks deliberate, read its history as `understand` step 3 says. Then stop: show the cause and the fix as the intent, with the repro under Verification.
2. **Fix.** Branch unless you are already off the default branch, and save `branch=`. Then `diagnose`, phases 5 and 6. If there is no seam for a regression test, say so in the report.
3. **Check.** `check` on the fix.
4. **Prove.** For a bug a user can see, `prove`: replay the original scenario.
5. **Ship.** Commit with a message that names the cause. When the intent includes a pull request, `ship` and save `pr=`. Otherwise `devflow flow done <id>`.
