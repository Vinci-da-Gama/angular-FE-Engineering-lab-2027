// Conventional Commits, enforced by the `.husky/commit-msg` hook.
//
// The preset's rule set is used as-is: allowed types are feat, fix, docs, style,
// refactor, perf, test, build, ci, chore, revert; header and body lines are capped at
// 100 characters. Merge and revert commits are ignored by the preset's defaults, so a
// GitHub merge commit does not have to look like a conventional one.
module.exports = { extends: ['@commitlint/config-conventional'] };
