# Model credits

Keep this credit visible in the app (for example in an About or Credits panel) wherever the model is shared.

> BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International

- Licence: https://creativecommons.org/licenses/by/4.0/
- Official licence page: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html (updated 2025-02-27)
- Paper: Mitsuhashi N. et al., "BodyParts3D: 3D structure database for anatomical concepts", Nucleic Acids Research 2009;37:D782-5. https://doi.org/10.1093/nar/gkn613

## Where the files came from

BodyParts3D release 3.0 (2011-09-15), as the STL copies in https://github.com/Kevin-Mattheus-Moerman/BodyParts3D (commit 2c83c698788cff57f6317bddcf712e7acfbea7d8), because the official download site was not reachable from the build machine.

That repository's README still quotes the older licence, CC Attribution-Share Alike 2.1 Japan. The official database page now states CC Attribution 4.0 International, and this project relies on the official page.

## Changes made to the original

- Converted to metres, Y up, facing +Z, feet at y=0; meshes simplified and compressed.
- Skin, hair, organs, vessels, nerves, platysma and some small hidden muscles left out. Bones, head, hands, feet and other muscles merged into a few "context" meshes.
- BodyParts3D has a separate mesh only for the Achilles tendon. The patellar, quadriceps, biceps and rotator cuff tendons are the tendon ends of the original muscle meshes, cut off at positions chosen by eye. The boundaries are approximate.
- The front sheets of the obliques and transversus abdominis that cover the abs were cut away so that rectus abdominis is visible.

Anatomy is one adult male. For general fitness information, not for medical use.
