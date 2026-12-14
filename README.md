# Said & Done

Said & Done is a discovery workspace for consultants. It turns interviews, notes and spreadsheets into a versioned workflow map, highlights conflicting accounts with links to the evidence, and helps a consultant decide what to fix before automating.

This repository is a staged release of the optimized Mac version. The first milestone contains the diagnosis foundation, PostgreSQL schema, synthetic demo and regression tests. The browser app and local Ollama integration arrive in later milestones.

## Check the foundation

Use Node.js 22.13 or later.

```bash
npm ci
npx tsc --noEmit
node --import tsx --test scripts/*.test.ts
```

Oak & Joint Carpentry and its business records are fictional.

## Credits

Originally built by Team A1 for Aylon's STG’26 hackathon challenge in Bragança. Team A1 included Bip Diwakar, Ekaterine Kopaliani, Yanish Shrestha and Ali Zein. The original implementation is team work. This repository groups the release by capability.
