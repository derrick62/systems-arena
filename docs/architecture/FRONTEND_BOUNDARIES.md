# Frontend boundaries

Status: Current implementation and target direction  
Owner: Frontend engineering  
Last verified: July 16, 2026

## Current Phase 1 boundary

New Systems Arena surfaces live in:

```text
frontend/src/pages/systems/
frontend/src/data/scenarioPreview.js
```

The static fixture deliberately isolates preview content from inherited
practice, problem, lobby, arena, and match APIs.

## Route ownership

`frontend/src/App.jsx` owns route coexistence and inherited redirects.
`frontend/src/components/Header/Header.jsx` owns player navigation and the
primary product brand.

## Transition rule

New Systems Arena components must not import inherited competition-domain
services merely to populate a visually complete page. Data should remain an
explicit preview fixture until a proper scenario API exists.

## Future boundary

When the backend scenario domain is introduced, the frontend should gain
focused services for:

- scenario catalogue reads;
- scenario briefing reads;
- incident session creation and resume;
- action submission;
- evidence streaming;
- health verification; and
- resolution reports and evaluations.

