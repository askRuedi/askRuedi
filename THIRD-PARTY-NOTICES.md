# Third-party notices

askRuedi is licensed under the MIT licence (see `LICENSE`). It ships some libraries written by
others. This file lists those that come with their own conditions.

## Eclipse Layout Kernel (ELK)

Ruedi uses the Eclipse Layout Kernel to arrange the cards of a view. It ships ELK unchanged:
the modules `org.eclipse.elk.core`, `org.eclipse.elk.graph`, `org.eclipse.elk.alg.common` and
`org.eclipse.elk.alg.layered`, version 0.12.2.

- Licence: Eclipse Public License 2.0 (https://www.eclipse.org/legal/epl-2.0/).
- Project page: https://eclipse.dev/elk/
- Source code: https://github.com/eclipse-elk/elk

ELK needs the following libraries, which Ruedi also ships unchanged:

| Library | Version | Licence | Source code |
| --- | --- | --- | --- |
| Eclipse Xbase runtime library (`org.eclipse.xtext.xbase.lib`) | 2.45.0 | Eclipse Public License 2.0 | https://github.com/eclipse-xtext/xtext |
| Eclipse Modeling Framework (`org.eclipse.emf.common`, `org.eclipse.emf.ecore`, `org.eclipse.emf.ecore.xmi`) | 2.12.0 | Eclipse Public License 1.0 (https://www.eclipse.org/legal/epl-v10.html) | https://github.com/eclipse-emf/org.eclipse.emf |
| Guava | as pinned by the Quarkus platform | Apache License 2.0 | https://github.com/google/guava |

## Zalando Tech Radar

The technology radar of the Technologies module is drawn by the Zalando Tech Radar. Ruedi ships
its `radar.js` in `frontend/src/vendor/zalando-tech-radar/`, from commit
`ebcbce3a7281c02ff182e58dc6781b1c9c22613f`, changed in three marked places so that it loads as a
module (d3 imported, the function exported, one loop variable declared). Its licence text is at
the top of that file.

- Licence: MIT, Copyright (c) 2017-2024 Zalando SE.
- Source code: https://github.com/zalando/tech-radar

It needs `d3-selection`, `d3-force` and `d3-shape` (ISC licence, https://github.com/d3), which
Ruedi ships unchanged.

## Devicon

The logos a technology can take from the icon library are from Devicon, release 2.18.0. Ruedi
ships one unchanged SVG per brand (its `original` drawing, else `plain`, else `line`; no
wordmarks, no fonts) in `backend/src/main/resources/icons/devicon/`, with an index made from
Devicon's `devicon.json` by `backend/scripts/devicon-icons.mjs` and Devicon's licence text
beside them. They are served by the application itself; nothing is loaded from a CDN.

- Licence: MIT, Copyright (c) 2015 konpa.
- Source code: https://github.com/devicons/devicon

The licence covers the icon files. The logos themselves are trademarks of their owners and are
shown only to identify the technology they stand for; that is no endorsement by, or of, their
owners. Someone who must not show a logo can remove it from a technology or upload their own.
