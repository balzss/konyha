const buildTime = new Date(__BUILD_TIME__).toLocaleString([], {
  dateStyle: 'medium',
  timeStyle: 'short',
})

/** The version of this build, linking to its release notes, with the commit and build time on hover */
export function SidebarBuildInfo() {
  return (
    <a
      href={`https://github.com/balzss/konyha/releases/tag/v${__APP_VERSION__}`}
      target="_blank"
      rel="noopener noreferrer"
      className="block w-full px-2 text-center text-xs text-muted-foreground hover:underline"
      title={`${__BUILD_SHA__} · ${buildTime}`}
    >
      v{__APP_VERSION__}
    </a>
  )
}
