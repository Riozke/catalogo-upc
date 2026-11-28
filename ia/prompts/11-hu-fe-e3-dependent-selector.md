# 11 — HU-FE-E3 dependent Category → SubCategory selector

Prompts by the developer, verbatim, in order. The `Q-1` and `Q-2` answers and the
browser-run instruction were pasted by the developer and were cut or shortened
by the paste in places; they are kept as received.

## Prompt 1

> Verify if this is implemented
>
> HU-E3
> Selección
> dependiente
> Categoría →
> SubCategoría
> Como administrador del catálogo, quiero
> que al elegir una Categoría solo se muestren
> sus SubCategorías, para evitar errores de
> clasificación.
> • Al cambiar la Categoría se recargan las
> SubCategorías y se limpia la selección anterior.

## Prompt 2

> yes, draft the spec and add the guard and tests

## Prompt 3

> show me the Q1

## Prompt 4

> Q-1: as proposed — always clear the SubCategory when the Category changes,
> in both create and edit. A SubCategory belongs to exactly one Category, so a
> kept value could never be valid, and it matches the card ("se limpia la
> selección anterior").
>
> Record in the spec that re-selecting the same Category is not a change and
> must not clear the SubCategory (the native select does not fire onChange for

## Prompt 5

> show me the q2

## Prompt 6

> Q-2: as proposed — unit-test the pure ordering guard and prove the wiring with
> a browser run; no jsdom or Testing Library.
>
> The browser run must actually reproduce the race, not just switch categories:
> delay the first GET /categories/:code/subcategories response (e.g. Playwright
> page.route on the first category's request, fulfilled ~1.5 s later), switch to
> a second category immediately, and assert that after the delayed response
> arrives the SubCategory list still shows only the second category's codes and
> the selection is empty. Record the steps and the result as the task's evidence.

## Prompt 7

> show me the q3

## Prompt 8

> Use the Chrome tools for the browser run; do not add Playwright or any other
> dependency to the repo.
>
> How to reproduce the race: web/src/lib/api/client.ts calls the global fetch on
> every request, so on /products/new (signed in as admin) patch window.fetch with
> javascript_tool before touching the form: [a `fetch` wrapper that delays the
> first `/categories/:code/subcategories` request by 1500 ms]
>
> Then select the first Category, immediately select a second one, wait ~2 s, and
> assert from the page (read_page or javascript_tool) that the SubCategory options
> are only the second Category's codes and the select's value is "". Run it once
> against the code before the guard (it should fail: the first Category's codes
> appear) and once after (it should pass), and record both results as F86's
> evidence. Take a screenshot of the passing state.

## Prompt 9

> run the edit-page and 400 checks

## Prompt 10

> yes, do AC3b, then docs, ia log and commits

## Prompt 11

> accepted, run the spec intake

## Prompt 12

> Show me the spec file

## Prompt 13

> Start with that card

## Prompt 14

> yes, go on with F87 and the close-out

## Prompt 15

> https://github.com/Riozke/catalogo-upc/pull/13 — Soluciona los conflicts en este pr
