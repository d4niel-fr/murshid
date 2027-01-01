import { useState } from 'react';
import type { AgentFile } from '@/components/agent/documents';
import type { LibraryPage, LibraryProps } from '../ports';
import type { PageProps } from './Shared';
import { Create, Files, Cv, WeekFile } from './Pages';
import { School, Team } from './School';
import { College, Opportunities } from './Explore';
import { Editor } from './Editor';
import './library.css';

export { clearLibrary } from './model';

const pages = {
  create: Create,
  files: Files,
  cv: Cv,
  'week-file': WeekFile,
  school: School,
  team: Team,
  college: College,
  opportunities: Opportunities,
} satisfies Record<LibraryPage, (props: PageProps) => React.JSX.Element>;

export function Library(props: LibraryProps) {
  const [draft, setDraft] = useState<{ doc: AgentFile; id?: number }>();
  const Page = pages[props.page];
  return (
    <div className="clay-library" lang={props.ar ? 'ar' : 'en'}>
      <Page {...props} edit={(doc, id) => setDraft({ doc, id })} />
      {draft && (
        <Editor
          {...draft}
          l={props.l}
          close={() => setDraft(undefined)}
          showFiles={() => {
            setDraft(undefined);
            props.navigate('files');
          }}
        />
      )}
    </div>
  );
}
