# Future Language Support

LiveCode Arena currently ships as a **C++ competitive coding platform** with provider-based execution. The current hosted/default path uses the isolated C++ runner (`isolated_cpp`). Piston remains a supported optional provider when a team has authorized public API access or runs a self-hosted Piston service.

## Current Position

- Production-supported language: C++
- Active hosted execution engine: `isolated_cpp`
- Optional execution providers: `piston`, `native_cpp`, and `auto`
- Required C++ compiler/runtime: `g++` in the isolated runner, or `gcc=10.2.0` when using Piston
- Primary execution boundary: `backend/services/executionEngineService.js`
- Current hosted runner service: `cpp-runner-service/`
- Provider implementations: `backend/execution_engine/providers/`
- Engine selector: `backend/services/executionEngineService.js`

Older inactive execution services and verifier scripts have been removed from the active codebase.

## Why C++ First

C++ keeps the learning and competition experience focused. It lets the platform provide consistent problem statements, expected outputs, compile/runtime feedback, and competition scoring without maintaining multiple incomplete language paths.

## Future Expansion Checklist

Before enabling Python, JavaScript, Java, or any other language:

- Choose the provider path for the language: self-hosted/authorized Piston, a new isolated runner, or another provider.
- Add and test the runtime in that provider.
- Add script/function harnesses for that language.
- Update `SUPPORTED_LANGUAGES`.
- Update editor language modes.
- Add language-specific starter code if needed.
- Add seed problems and test cases that actually fit the language.
- Extend health checks so the configured provider can prove the runtime is ready.
- Run practice, arena, admin import, queue, worker, and health-check smoke tests.

## Expansion Rule

Do not treat language support as a config-only change.

Each language needs:

- runtime installation and health proof,
- backend harnesses and normalization,
- frontend editor mode and starter code,
- content written for that language,
- admin validation/import support,
- production smoke coverage,
- documentation updates.

The expansion should be treated as a full product feature, not a config-only change.
