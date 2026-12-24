# Contributing

Ideas, corrections and tours are welcome, including from people who have never contributed to a project before. If
something in the app is scientifically wrong or confusing, that is a bug: please open an issue.

## Good first contributions

- [Write a guided tour](docs/WRITING-TOURS.md), or improve the wording of one
- Add a city or a Moon site in `src/data/`
- Translate the interface: its text is in `src/ui/strings.ts`, the tours are in `src/tours/content/`

## Working on the code

```sh
npm install
npm run dev         # start the app
npm test            # all tests, a few seconds
npm run typecheck
npm run build
```

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first. The comment at the top of `src/core/types.ts` explains the
coordinates and units that every module uses.

To see what a change looks like, start the app and take screenshots of any scenes you describe in a JSON file. The
script needs Google Chrome; its header explains the format.

```sh
npm run shot -- http://localhost:5173/ scenes.json .shots
```

## Before you open a pull request

- Tests, type check and build pass.
- Facts have a source, or better, a test. Tours are checked this way: if the text says the Moon is up, a test says so too.
- New images or data allow redistribution and are listed in [CREDITS.md](CREDITS.md).
- Text is short and clear enough for a ten-year-old.
