# Deployment on AWS

How the Compose stack in `compose.yaml` maps to AWS. This is a target design; the
repository ships no infrastructure code yet.

```mermaid
flowchart LR
  user[Browser] --> cf[CloudFront + WAF]
  cf --> alb[Application Load Balancer]
  subgraph vpc[VPC, two availability zones]
    alb --> web[ECS Fargate: web, nginx]
    web -->|/api| api[ECS Fargate: api]
    api --> rds[(RDS PostgreSQL 17, Multi-AZ)]
    migrate[ECS task: migrate] --> rds
  end
  api -.-> sm[Secrets Manager]
  api -.-> cw[CloudWatch Logs]
  gha[GitHub Actions, OIDC] --> ecr[ECR] --> web
  ecr --> api
```

| Compose service | AWS                                                 | Notes                                                                                                        |
| --------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `web`           | ECS Fargate service behind an ALB                   | Same image. nginx keeps serving the SPA, the security headers and the `/api` proxy, so one origin stays.     |
| `api`           | ECS Fargate service, private subnets                | Two or more tasks. Health checks use `/health/ready`. No public IP.                                          |
| `migrate`       | One-off ECS task run by the deploy pipeline         | Runs `prisma migrate deploy` before the new API tasks start. `SEED` stays `false` outside demo environments. |
| `db`            | RDS for PostgreSQL 17, Multi-AZ, encrypted, backups | Reachable only from the API and migrate security groups.                                                     |
| `.env`          | Secrets Manager and task definition variables       | `DATABASE_URL` and seed passwords as secrets, the rest as plain variables.                                   |

Production settings:

| Variable           | Value                                                    |
| ------------------ | -------------------------------------------------------- |
| `COOKIE_SECURE`    | `true`, so the cookie becomes `__Host-sid` with `Secure` |
| `TRUST_PROXY`      | on, with the hop count below                             |
| `ALLOWED_ORIGINS`  | the public HTTPS origin only                             |
| `API_DOCS_ENABLED` | `false`                                                  |

TLS ends at CloudFront with an ACM certificate; CloudFront to the ALB uses HTTPS too.
CloudFront caches only the hashed static assets; `/api` and `index.html` are not cached.
AWS WAF adds managed rule sets and an IP rate rule in front of the application limits.

## Delivery

1. CI passes on `main` (the same checks as today).
2. A deploy workflow assumes an AWS role through GitHub OIDC, so no long-lived keys,
   and pushes the `api`, `migrate` and `web` images to ECR, tagged with the commit SHA.
3. It runs the migrate task and waits for it to succeed.
4. It updates the ECS services. Rolling deployments with the circuit breaker roll back
   when new tasks fail their health checks.

Migrations must stay backward compatible with the running API version (expand, then
contract), because old and new tasks overlap during a rollout.

## Changes the code would need

- `TRUST_PROXY` trusts one proxy today (nginx in Compose). Behind CloudFront, the ALB
  and nginx it has to trust three hops, or the rate limits key on a CloudFront address
  instead of the client. It becomes a hop count setting.
- Rate limits are per process today. Several API tasks need a shared throttler store,
  for example ElastiCache for Redis.
- A scheduled task (EventBridge Scheduler and an ECS task) to delete expired sessions.
- CloudWatch alarms on 5xx rate, latency and RDS CPU and connections.

The infrastructure would be AWS CDK in TypeScript in `infrastructure/cdk`, with
`cdk synth` and `cdk diff` in CI.
