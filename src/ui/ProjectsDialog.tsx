import { useCallback, useEffect, useRef, useState } from 'react';
import { formatBytes } from '../core/limits.ts';
import { shortTime } from '../core/time.ts';
import { timelineLength } from '../core/timeline.ts';
import type { MediaAsset } from '../core/types.ts';
import { deleteProject, describeOpen, downloadProject, duplicateProject, newProject, openProject, openProjectFile } from '../state/actions.ts';
import { PROJECT_FILE } from '../state/projectFiles.ts';
import { listLibrary, type SavedProject } from '../state/storage.ts';
import { notify, useEditor } from '../state/store.ts';
import { ConfirmDialog } from './Dialogs.tsx';
import { Copy, Export, Folder, More, Plus, Trash } from './icons.tsx';
import { Button, Dialog, DialogActions, EmptyState, MenuButton } from './kit/index.ts';

const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const when = (time: number) => (new Date(time).toDateString() === new Date().toDateString() ? `Today, ${clock.format(time)}` : day.format(time));

const sizeOf = (projects: readonly SavedProject[]) => {
  // Copies share videos, so each file counts once.
  const assets = new Map<string, MediaAsset>(projects.flatMap(({ project }) => Object.entries(project.assets)));
  return [...assets.values()].reduce((sum, asset) => sum + asset.size, 0);
};

/** The open project first, then the others, newest first. */
async function load(): Promise<SavedProject[]> {
  const open = describeOpen();
  const { entries, complete } = await listLibrary();
  if (!complete) notify('One of your saved projects could not be read, so it is not listed.', 'error');
  // The stored copy of the open project is older than what is on screen.
  const others = entries.filter((entry) => entry.project.id !== open?.project.id).sort((a, b) => b.savedAt - a.savedAt);
  return open ? [open, ...others] : others;
}

export function ProjectsDialog() {
  const openId = useEditor((s) => s.history.present.id);
  // Right after a refresh the open project has no thumbnail yet, so look again once it has.
  const pictured = useEditor((s) => !!s.visuals[s.history.present.clips[0]?.assetId ?? '']?.thumbs.some(Boolean));
  const [projects, setProjects] = useState<SavedProject[] | null>(null);
  const [packing, setPacking] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [deleting, setDeleting] = useState<SavedProject | null>(null);
  const close = () => useEditor.setState({ dialog: null });
  const refresh = useCallback(
    () =>
      load().then(setProjects, (error) => {
        console.error(error);
        notify('Your saved projects could not be read.', 'error');
        setProjects([]);
      }),
    [],
  );
  useEffect(() => void refresh(), [refresh, pictured]);

  return (
    <Dialog title="Your projects" size="l" onClose={close}>
      {projects?.length === 0 ? (
        <EmptyState title="No saved projects yet" icon={Folder}>
          Add a video and your project is kept here, on this device.
        </EmptyState>
      ) : (
        <ul className="projects">
          {projects?.map((entry) => {
            const { project, cover, savedAt } = entry;
            const current = project.id === openId;
            return (
              <li key={project.id} className="project-card" data-current={current || undefined}>
                <button
                  type="button"
                  className="project-open"
                  aria-current={current || undefined}
                  onClick={() => {
                    close();
                    if (!current) void openProject(project.id);
                  }}
                >
                  <span className="project-cover">
                    {cover ? <img src={cover} alt="" /> : <Folder />}
                    <span className="chip">{shortTime(timelineLength(project.clips))}</span>
                  </span>
                  <strong>{project.name || 'Untitled'}</strong>
                  <span>{current ? 'Open now' : when(savedAt)}</span>
                </button>
                <MenuButton
                  label={`More for ${project.name || 'Untitled'}`}
                  icon={More}
                  items={[
                    { label: 'Make a copy', icon: Copy, onSelect: () => void duplicateProject(entry).then(refresh, () => notify('The copy could not be saved.', 'error')) },
                    {
                      label: 'Save as a file', icon: Export, disabled: packing !== null,
                      onSelect: () => {
                        setPacking(0);
                        void downloadProject(project, setPacking).finally(() => setPacking(null));
                      },
                    },
                    null,
                    { label: 'Delete', icon: Trash, danger: true, onSelect: () => setDeleting(entry) },
                  ]}
                />
              </li>
            );
          })}
        </ul>
      )}
      <DialogActions>
        <span className="project-space">
          {packing !== null ? `Making the file: ${Math.round(packing * 100)}%` : projects?.length ? `${formatBytes(sizeOf(projects))} of video on this device` : ''}
        </span>
        <Button onClick={close}>Close</Button>
        <Button hint="Opens an .offcut file saved from here or from another computer" onClick={() => input.current!.click()}>
          Open a file
        </Button>
        <input
          ref={input}
          type="file"
          aria-label="Project file"
          accept={PROJECT_FILE}
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            close();
            void openProjectFile(file);
          }}
        />
        <Button
          variant="primary"
          icon={Plus}
          onClick={() => {
            close();
            void newProject();
          }}
        >
          New project
        </Button>
      </DialogActions>
      {deleting && (
        <ConfirmDialog
          title={`Delete “${deleting.project.name || 'Untitled'}”?`}
          body="This deletes the project and its copies of your videos from this browser. Your original files are not touched. This can’t be undone."
          action="Delete project"
          onClose={(yes) => {
            setDeleting(null);
            if (yes) {
              void deleteProject(deleting.project.id)
                .catch(() => notify('The project could not be deleted. Please try again.', 'error'))
                .then(refresh);
            }
          }}
        />
      )}
    </Dialog>
  );
}
