
  # SkoolHaus Animated Login Page

  This is a code bundle for SkoolHaus Animated Login Page. The original project is available at https://www.figma.com/design/7EJAKFGrLYhq60NcEd2VSl/SkoolHaus-Animated-Login-Page.

  ## Running the code

  Run `npm i` to install the dependencies.

  Run `npm run dev` to start the development server.
  
## Backend

This frontend talks to the SkoolHaus-BE backend's `/api/v1`. See [docs/api-map.md](docs/api-map.md)
for how sign-in works now and which screens still use the old endpoints.

## The SkoolHaus team console

`/ops` is a separate sign-in for the SkoolHaus team, who onboard, pause and offboard
schools and switch their modules. School accounts can't sign in there, and nothing a
school can do adds schools or changes modules. The backend README says how to add a team
member.

## Docker

```bash
docker build -t skoolhaus-web .
docker run -p 8080:80 -e API_UPSTREAM=<api host>:8000 skoolhaus-web
```

nginx serves the built app and passes `/api` to `API_UPSTREAM`, so the app and the API
share one address. To run the whole system, use `docker-compose.full.yml` in the SkoolHaus-BE
repo, with this repo checked out next to it as `SkoolHaus-FE`.

nginx also sends the security headers (a Content-Security-Policy that lists Google Fonts
and Razorpay's checkout, HSTS when the visit came over HTTPS) on every path. Serve it
behind HTTPS (a load balancer, Caddy or Cloudflare). Two more settings:

- `REAL_IP_FROM`: the address or network of a load balancer in front, whose
  `X-Forwarded-For` is believed (none by default). The API gets the visitor's own address.
- `CSP_EXTRA_CONNECT`: another address the app may call, when the image was built with
  `VITE_API_BASE_URL` pointing at a separate API.

## Checks on GitHub

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main` and `dev`:
a strict type check of the API client, the production build, the build of the emulated
click-through, `npm audit` for the shipped packages, and the Docker image with a health
check and its security headers. `codeql.yml` and `secrets.yml` (gitleaks) scan the code
and every commit; Dependabot opens update pull requests each week.
