# iDontVapeApp

## How we ship

Every change is a short branch and one pull request into `main` (squash merge, branch deleted). The ruleset on `main` requires the checks to pass on an up-to-date branch: the one `check`, `PR title` (`type(scope): summary`), `PR size` (400 changed lines, lockfiles and generated files left out; the `big-ok` label for an exception) and `gitleaks`. Merging to `main` changes nothing for users: a release goes to TestFlight, then a phased App Store release the owner submits.

Roll back: pause the phased release in App Store Connect and turn the feature off by its remote flag, then a PR reverting the squash commit and a new build.
