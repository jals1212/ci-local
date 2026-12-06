# Changelog

Each release of `@jals1212/ci-local-pi`. Versions follow
[semantic versioning](https://semver.org); before 1.0.0 a minor version may
add or change behaviour and a patch version fixes.

## Unreleased

## 0.8.0

### Added

- Program Status Protocol (OSC 7501): in any terminal, the status line is also
  the terminal's `ci` record (`working`, `done`, `error` or `idle`, from the
  run's own state), written to stdout when it is a terminal and cleared when
  the line goes.

### Removed

- The Herdr channels: the pane's `$ci` token over Herdr's socket
  (`HERDR_SOCKET_PATH`, refreshed every 10 seconds) and the herdr-app
  terminal's `ci` label (`hc label`). OSC 7501 is now the only report to the
  terminal; a herdr-core terminal keeps it as `records.ci`. The exports
  `herdrPane`, `herdrSend`, `herdrReport`, `herdrAppTerminal`, `herdrAppSend`,
  `createHerdrPublisher` and the `HERDR_*` constants are gone;
  `createHerdrLine` is now `createTerminalLine` (`TERMINAL_RESULT_MS`,
  `TERMINAL_LINE_MAX`).

## 0.7.1

### Fixed

- The README says how to show the herdr-app `ci` label: clone the layout and
  the `agents` mod, point the layout to the clone, and add the label's line
  to each agent's row.

## 0.7.0

### Added

- herdr-app: in a terminal of the Herdr app (`HC_TERMINAL_ID`), the status
  line is also the terminal's `ci` label (`hc label`), cleared when the
  session ends or starts in another terminal. The Herdr (TUI) `$ci` token is
  unchanged.

## 0.6.0

### Added

- A preview image (`pi.image`) for the Pi package gallery, also shown at the
  top of the README.

## 0.5.2

### Fixed

- The skill names both places of the settings file (`~/.ci-local/config.json`,
  `~/.config/ci-local/config.json`) and says two runs of the same project never
  go at once (ci-local 0.10.1), so a run waiting for its own project is not
  taken for a stuck queue.

## 0.5.1

### Fixed

- The skill says runs may go several at once (`CI_LOCAL_MAX_RUNS`, or
  `maxRuns` in `~/.ci-local/config.json`, from ci-local 0.10.0), and names the
  README's queue section by its new title.

## 0.5.0

### Added

- The status line of a finished run says when it ended, so an old result is
  not taken for a new one: how long ago for its first hour
  (`🚦 ci-local · ✗ failed at lint · 32s · 10m ago`), then the local time it
  ended (`· 13:10`). (#58)

## 0.4.0

### Added

- Herdr sidebar: in a Herdr pane, the status line is also the pane's `$ci`
  metadata token while a run is in flight and for 5 minutes after it ends, so
  a `["$ci"]` row in Herdr's Agents sidebar shows ci-local next to the
  agent. Display only, refreshed with a 30-second TTL, and cleared when the
  session ends. (#54)

## 0.3.1

### Fixed

- A `ci-local.config.sh` written after the session started is now followed:
  `ci_local_run`, or the end of a turn, sets up the status line, the cards and
  the end card, which before came only after a `/reload`. When nothing can
  follow the run (no UI, or no events file), `ci_local_run` no longer promises
  a footer or an end card. (#51)

## 0.3.0

### Changed

- Status line: a `·` separates the name from the state, as other footer
  integrations do (`🚦 ci-local · ✓ passed · 4m12s`, was
  `🚦 ci-local ✓ passed · 4m12s`). (#45)

## 0.2.0

### Added

- Tool `ci_local_run`: starts a run of the repository's own ci-local
  (`node_modules/.bin`, else `PATH`) detached from Pi, for this session.
  (#42, #43)
  - It returns once the run is queued or started, or with ci-local's output
    when it ends first (`--list`, a usage or config error, `--no-wait` on a
    busy machine).
  - No background job, so no job notice: the footer and the end card report
    the run.
  - A launch that ends after the tool returned, without the session ever
    seeing its run, gets an end card of its own with the end of its output.
  - Launch outputs live under `$TMPDIR` and are removed after a week.
- Skill: starts runs with `ci_local_run` when present. (#42)

### Changed

- Status line: the state's glyph sits by the state, after the name
  (`🚦 ci-local ✓ passed · 4m12s`, was `🚦 ✓ ci-local passed`). (#40)
- Status line: a queued run says how many runs are ahead of it and which one
  is running (`🚦 ci-local ◌ queued · 2 ahead (erp-ci running)`). It said
  only `behind erp-ci`, the run at the head of the queue, so every waiting
  session read the same. (#40)

## 0.1.1

### Changed

- The bridge role is gone from the extension: the CLI 0.8.0 no longer has a
  bridge. The flag that keeps a CLI 0.7.x bridge quiet while this package is
  loaded stays. (#35)

## 0.1.0

### Added

- First release as its own package; until now it shipped inside
  `@jals1212/ci-local` (0.4.0–0.6.x). (#35)
