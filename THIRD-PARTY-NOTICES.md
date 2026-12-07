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
