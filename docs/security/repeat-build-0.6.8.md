# Release 0.6.8, packed again

Shows that the source of 0.6.8 gives the tarballs npm serves, and what differed. Made on 2 January 2027.

| | npm's | Packed again, twice |
| --- | --- | --- |
| Commit | `dacc06f6a7e6ad11fc7af9a7e2620ba615a24ceb` | The same, in two separate clones |
| Where | [The release run](https://github.com/lasrod/datum-ui/actions/runs/53214999938), on a GitHub runner | One Windows 11 machine, Node 24.3.0, pnpm 10.12.4 |
| Packing script | The commit's own `scripts/release-pack.mjs` | The corrected one, as on master since `fa18d73` |
| Command | `pnpm release:pack` | The same with `--allow-dirty`, for the changed script |

SHA-256 of each tarball. The two sets packed again were the same as each other in all six.

| Package | npm's | Packed again |
| --- | --- | --- |
| `datum-charts` | `84868238a533f1d7ad160b88ad9fe5b1c2934e4e761bd762b367ab873bd74b5f` | The same |
| `datum-css` | `d170e433ec099b053e73248b0ca2e7da284a9e7750a5e0ba10062b463969f3eb` | The same |
| `datum-fonts` | `d231b8be46a4f36688d4e213fad9cc46a2b6777b04b7349d223bb8b71488ccfa` | The same |
| `datum-quantity` | `9deb5cb11001d3e2de1569c7d845ca30996fe6925f650a7aa6c21ccb7f1ee2d8` | The same |
| `datum-tokens` | `b5bda59871da0f8a777f15b088e1caf749dbdd0364c8f949493b9641209d9217` | The same |
| `datum-react` | `4368a19efd775b93ea94d3b158aba76cfdc252abcd3ad768c66b9cc186fd325e` | `119c0606f28ea8de76a9bd0ac22ac634cb7194d6bd98da3744c415fba533cd38` |

**Why `datum-react` differs:** the old script left the order of its dependencies in `package.json` to chance, and the corrected one
fixes it. Compared file by file, nothing else differed.

**To repeat it:** clone the repository, check out the commit, copy `scripts/release-pack.mjs` from `fa18d73`, run
`pnpm install --frozen-lockfile` and the command, and compare with `npm pack @assurance-forge/datum-<name>@0.6.8`.
