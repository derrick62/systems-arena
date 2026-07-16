# Execution Engine Setup

This file is kept for older links.

The canonical execution documentation now lives at [EXECUTION.md](./EXECUTION.md).

Use that guide for:

- current execution-provider architecture
- isolated C++ runner setup
- optional Piston setup
- `native_cpp` development fallback rules
- Render deployment notes
- runner security requirements
- execution troubleshooting

Quick local dependency start:

```bash
docker compose up -d --build mysql redis phpmyadmin isolated-cpp-runner
curl http://localhost:4010/health/ready
```

Recommended local backend execution environment:

```env
EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
SUPPORTED_LANGUAGES=cpp
ISOLATED_CPP_RUNNER_URL=http://localhost:4010
RUNNER_API_KEY=local-dev-runner-secret
ALLOW_NATIVE_CPP_RUNNER=true
ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=false
```
