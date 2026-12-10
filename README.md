# bobunblocking.online

bob unblocking co. static site on github pages, plus one tiny api on the home server for filter reports.

- `/games/` 86 games. "save offline" puts a whole game in the browser so it loads with no internet or after the domain gets blocked
- `/tools/` 15 tools: calculator, graphing calculator, grade calculator, citation maker (mla/apa), flashcards, notes, unit converter, text tools, typing test, timer/pomodoro, noise machine, piano, draw, random (coin/dice/wheel/teams/passwords), qr codes
- `/check/` tests if a site loads on your network, plus crowd reports per school filter
- `/bookmarklets/` 20 drag-to-bookmarks-bar tools
- `/settings/` themes, play time stats, tab cloak, panic key, about:blank mode, save export/import, offline storage
- `/docs/` fake doc boss screen. mash keys and an essay types itself. esc 3 times goes back
- `sw.js` the offline worker. bump `SHELL` in it when you change site pages so people get the new ones
- `g/files.json` list of every file per game, used by "save offline". regenerate it if you add a game:

```bash
python3 -c "import os,json;r='g';json.dump({g:{'size':sum(os.path.getsize(os.path.join(d,f)) for d,_,fs in os.walk(os.path.join(r,g)) for f in fs),'files':sorted('/'+os.path.join(d,f) for d,_,fs in os.walk(os.path.join(r,g)) for f in fs)} for g in sorted(os.listdir(r)) if os.path.isdir(os.path.join(r,g))},open('g/files.json','w'),separators=(',',':'))"
```

## reports api (api.bobunblocking.online)

node, no dependencies, keeps everything in `/srv/server/bob-api/data/reports.json`.

```bash
mkdir -p /srv/server/bob-api/data && cd /srv/server/bob-api
for f in Dockerfile package.json server.js; do curl -fsSLO https://raw.githubusercontent.com/nodnalnodnal/bobunblocking.online/main/server/$f; done
docker build -t bob-api .
NET=$(docker inspect caddy -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}' | awk '{print $1}')
docker run -d --name bob-api --restart unless-stopped --network "$NET" -v /srv/server/bob-api/data:/data bob-api
printf '\napi.bobunblocking.online {\n\treverse_proxy bob-api:8080\n}\n' >> /srv/server/caddy/Caddyfile
docker exec caddy caddy reload --config /etc/caddy/Caddyfile
```

then in namecheap add an A record `api` on bobunblocking.online pointing at the home ip. if you use the ddns script, bobunblocking.online has its own dynamic dns password, so add a second line for it.

update after changing server.js:

```bash
cd /srv/server/bob-api && curl -fsSLO https://raw.githubusercontent.com/nodnalnodnal/bobunblocking.online/main/server/server.js && docker build -t bob-api . && docker rm -f bob-api && NET=$(docker inspect caddy -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}' | awk '{print $1}') && docker run -d --name bob-api --restart unless-stopped --network "$NET" -v /srv/server/bob-api/data:/data bob-api
```
