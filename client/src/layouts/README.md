Reserved for shared page layouts (e.g. a common shell wrapping multiple routes).
Currently `Header` is composed directly into each page, since the app only has
two authenticated views (Dashboard, Editor) with slightly different header
actions — not enough shared chrome yet to justify a dedicated layout wrapper.
