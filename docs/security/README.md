# Security case

Why DATUM's packages can be relied on, as an argument with its evidence, and the reviews that test it.

| File | What it is |
| --- | --- |
| [assurance.sacm](assurance.sacm) | The argument, in GSN, held as SACM 2.3. Open it in Assurance Forge |
| [evidence.md](evidence.md) | What each Solution of the argument rests on, one section each |
| [repeat-build-0.6.8.md](repeat-build-0.6.8.md) | Release 0.6.8 packed again, with the hashes |
| [review-2027-01-02.md](review-2027-01-02.md) | The first security review: what was found, and what became of it |

The same case in prose is [assurance-case.md](../assurance-case.md), and the threats are in the
[threat model](../threat-model.md).

## How it is kept

1. **The argument stays short.** A node is one claim. A Solution links its section of `evidence.md`, beside it, and the detail is
   there. The case and its evidence are read from the same commit.
2. **The maintainer decides what it says.** An agent proposes each part in Assurance Forge, and the maintainer accepts,
   changes or rejects it.
3. **A claim with no evidence stays open,** marked undeveloped. It is not worded around.
4. **It is reviewed in Assurance Forge.** Each finding is answered by a change to the case or to the repository, or by a
   reason. A fix comes with a test that failed before it.
5. **It is read again** when the threat model changes, and before a minor release.
