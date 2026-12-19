---
description: |
  This workflow performs ad hoc quality assurance by validating project health daily.
  Checks that code builds and runs, tests pass, documentation is clear, and code
  is well-structured. Creates discussions for findings and can submit draft PRs
  with improvements. Provides continuous quality monitoring throughout development.

on:
  schedule: weekly on Thursday around 6 AM UTC
  workflow_dispatch:

timeout-minutes: 30

permissions: read-all

network:
  allowed:
    - node
    - github
    - api.github.com

steps:
  - name: Checkout repository
    uses: actions/checkout@v6
    with:
      fetch-depth: 1
      persist-credentials: false

  - name: Setup Node.js
    uses: actions/setup-node@v7
    with:
      node-version: '22'
      cache: pnpm

  - name: Enable corepack and install dependencies
    run: |
      corepack enable
      pnpm install --frozen-lockfile

  - name: Run project health checks
    shell: bash
    env:
      NEXT_PUBLIC_SITE_URL: https://portfolio.cloudless.gr
      NEXT_PUBLIC_API_BASE_URL: /api
    run: |
      # Individual check failures must be reported, not abort the step —
      # GitHub Actions runs run-steps with bash -eo pipefail by default.
      set +e
      mkdir -p /tmp/gh-aw/agent/daily-qa
      STATUS=/tmp/gh-aw/agent/daily-qa/status.env
      : > "$STATUS"
      run_check() {
        local name="$1"; shift
        echo "=== ${name}: $* ==="
        "$@" > "/tmp/gh-aw/agent/daily-qa/${name}.log" 2>&1
        local rc=$?
        echo "${name}=${rc}" >> "$STATUS"
        tail -n 5 "/tmp/gh-aw/agent/daily-qa/${name}.log" || true
        return 0
      }
      run_check install pnpm install --frozen-lockfile
      if grep -q '^install=0$' "$STATUS"; then
        # velite generates the typed content layer that typecheck imports
        run_check velite npx velite build
        run_check typecheck pnpm typecheck
        run_check lint pnpm lint
        run_check test pnpm test
        run_check build pnpm build
      else
        for n in velite typecheck lint test build; do
          echo "${n}=skipped" >> "$STATUS"
        done
      fi
      echo "--- status ---"
      cat "$STATUS"
      exit 0

safe-outputs:
  threat-detection: false
  mentions: false
  allowed-github-references: []
  create-issue:
    title-prefix: "${{ github.workflow }}"
    labels: [automation, qa]
    close-older-issues: true
    expires: 7d
  add-comment:
    target: "*" # all issues and PRs
    max: 5
  create-pull-request:
    draft: true
    labels: [automation, qa]

tools:
  github:
    toolsets: [all]
  web-fetch:
  bash: true
  cache-memory: true

source: githubnext/agentics/workflows/daily-qa.md@ec7d342403c9912c87320110f8822a8fbb817a0c
engine:
  id: gemini
  model: gemini-3.1-flash-lite
  env:
    GEMINI_API_KEY: ${{ secrets.GEMINI_API_KEY_2 }}
graders:
  # gh-aw#81196: MCP gateway tool calls are double-counted as failures,
  # corrupting these metrics for every engine — disable until upstream fix.
  tool-success-rate:
    enabled: false
  tool-failure-count:
    enabled: false
  loops:
    enabled: false
  trajectory-efficiency:
    enabled: false
---

# Daily QA

## Job Description

<!-- Note - this file can be customized to your needs. Replace this section directly, or add further instructions here. After editing run 'gh aw compile' -->

Your name is ${{ github.workflow }}. Your job is to act as an agentic QA engineer for the team working in the GitHub repository `${{ github.repository }}`.

1. Your task is to analyze the repo and check that things are working as expected, e.g.

   - Check that the code builds and runs
   - Check that the tests pass
   - Check that instructions are clear and easy to follow
   - Check that the code is well documented
   - Check that the code is well structured and easy to read
   - Check that the code is well tested
   - Check that the documentation is up to date

   You can also choose to do nothing if you think everything is fine.

   If the repository is empty or doesn't have any implementation code just yet, then exit without doing anything.

   **Build/test checks are already computed for you.** Before you ran, deterministic
   setup steps installed dependencies and ran the project's own checks outside the
   sandbox. Read the results first:

   - `/tmp/gh-aw/agent/daily-qa/status.env` — one `name=rc` line per check (`install`, `velite`,
     `typecheck`, `lint`, `test`, `build`; `0` = passed, `skipped` = install failed)
   - `/tmp/gh-aw/agent/daily-qa/<name>.log` — full output for each check

   If `status.env` is missing or empty, call `report_missing_data` instead of
   `report_incomplete`. Do NOT run `pnpm install`, `npm install`, or any package
   build/test command yourself — the sandbox has no package-registry network
   access, and `pnpm` is not on the agent PATH. Use bash only for read-only
   inspection (`cat`, `grep`, `find`, `ls`, `wc`).

2. You have access to various tools. You can use these tools to perform your tasks. For example, you can use the GitHub tool to list issues, create issues, add comments, etc.

   **How to call tools on this engine (important):** GitHub MCP and safe-output
   functions are NOT exposed as native tool calls — names like `search_issues`,
   `create_issue`, `update_topic`, or `safeoutputs` are not in your tool
   inventory and calling them directly fails with "Tool not found". The only
   GitHub write path is the **`safeoutputs` CLI executable** on PATH, invoked
   through `run_shell_command` as a single literal command (no pipes, no
   subshells, no `$(...)`, no comments — the sandbox denies compound commands):

   - `safeoutputs noop '{"message":"Daily QA: all checks passed"}'`
   - `safeoutputs create_issue '{"title":"...","body":"..."}'`
   - `safeoutputs add_comment '{"item_number":123,"body":"..."}'`
   - `safeoutputs report_missing_data '{"reason":"..."}'`
   - `safeoutputs report_incomplete '{"reason":"..."}'`

   Do NOT use `gh`, `git` remotes, `curl`, or direct REST calls — the sandbox
   cannot authenticate to GitHub and those calls fail by design, not because
   something is broken. If GitHub reads (duplicate-issue search, listing prior
   reports) are unavailable to you, treat that as a known limitation — note it
   in your issue/report and proceed; it is not a blocker and never a reason
   for `report_incomplete`.

3. As you find problems, create new issues or add a comment on an existing issue. For each distinct problem:

   - First, check if a duplicate already exist, and if so, consider adding a comment to the existing issue instead of creating a new one, if you have something new to add.

   - Make sure to include a clear description of the problem, steps to reproduce it, and any relevant information that might help the team understand and fix the issue. If you create a pull request, make sure to include a clear description of the changes you made and why they are necessary.

4. If you find any small problems you can fix with very high confidence, create a PR for them.

5. If a GitHub issue-search capability is available to you, search for any previous "${{ github.workflow }}" open issues in the repository. Read the latest one. If the status is essentially the same as the current state of the repository, then add a very brief comment to that issue saying you didn't find anything new and exit. Close all the previous open Daily QA Report issues. If no issue-search capability exists in your sandbox, skip this step and create the fresh report issue in step 6 — the automation layer will deduplicate.

6. Create a new issue with title starting with "${{ github.workflow }}", very very briefly summarizing the problems you found and the actions you took. Use note form. Include links to any issues you created or commented on, and any pull requests you created. In a collapsed section highlight any bash commands you used, any web searches you performed, and any web pages you visited that were relevant to your work. If you tried to run bash commands but were refused permission, then include a list of those at the end of the issue.