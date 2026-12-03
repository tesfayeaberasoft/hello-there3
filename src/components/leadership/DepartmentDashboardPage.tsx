import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, Building2, CalendarDays, ChevronRight, ListChecks, ShieldOff, Users, Activity } from "lucide-react";
import { t } from "@/i18n";
import { useDb } from "@/stores/db";
import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { DateText } from "@/components/common/DateText";
import { Button } from "@/components/ui/button";
import { useScopedPath } from "@/hooks/use-scoped-path";
import { todayIso } from "@/lib/ethiopian-calendar";
import { cn } from "@/lib/utils";
import { assignmentPermissions, departmentRecords, departmentSections, type DepartmentSection } from "@/lib/rules/leadership-assignments";
import { useMyLeadership } from "./use-my-leadership";

const L = t.studentLeadership;

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border bg-background p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 min-w-0 break-words text-sm font-semibold text-navy">{children}</dd>
    </div>
  );
}

/** Separate management page for a student's active leadership assignment; the student pages stay untouched. */
export function DepartmentDashboardPage() {
  const { active, history, tenantId } = useMyLeadership();
  const db = useDb();
  const scope = useScopedPath();
  const search: Record<string, unknown> = useRouterState({ select: (s) => s.location.search });
  const wanted = typeof search["d"] === "string" ? search["d"] : undefined;
  const tab = typeof search["tab"] === "string" ? search["tab"] : "overview";
  const today = todayIso();
  // A department in the URL must be one the student actively leads; nothing else opens.
  const assignment = wanted ? active.find((h) => h.departmentId === wanted) : active[0];
  const dept = db.departments.find((x) => x.id === assignment?.departmentId);
  const to = scope("/department") as "/department";
  const back = (
    <Button asChild variant="outline" className="tap h-auto whitespace-normal">
      <Link to={scope("/dashboard") as "/dashboard"}><ArrowLeft className="h-4 w-4 shrink-0" aria-hidden /><span className="min-w-0 break-words">{L.backToStudent}</span></Link>
    </Button>
  );

  if (!assignment || !dept) {
    return (
      <div className="mx-auto mt-10 flex max-w-md flex-col items-center gap-3 rounded-2xl border bg-card p-8 text-center shadow-card">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-destructive/12 text-destructive"><ShieldOff className="h-6 w-6" aria-hidden /></span>
        <h1 className="text-lg font-semibold">{L.noAccessTitle}</h1>
        <p className="text-sm text-muted-foreground">{L.noAccessBody}</p>
        {back}
      </div>
    );
  }

  const permissions = assignmentPermissions(assignment, db.departments);
  const sections = departmentSections(permissions);
  const section: DepartmentSection = sections.find((s) => s === tab) ?? "overview";
  const data = departmentRecords(dept.id, tenantId, today, { members: db.departmentMembers, holders: db.roleHolders, tasks: db.tasks, announcements: db.announcements });
  const open = data.tasks.filter((x) => x.status !== "Completed").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const events = db.events.filter((e) => e.endDate >= today).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const done = data.tasks.length - open.length;
  const studentName = (id: string) => db.students.find((s) => s.id === id)?.fullName ?? t.workspace.none;
  const statusLabel = (s: string | undefined) => L.statuses[(s ?? "active") as keyof typeof L.statuses];
  const taskStatus = t.status as Record<string, string>;
  const searchFor = (d: string, next: DepartmentSection) => ({ d, ...(next === "overview" ? {} : { tab: next }) }) as never;

  const taskList = (rows: typeof data.tasks) => rows.length ? (
    <ul className="divide-y">
      {rows.map((x) => (
        <li key={x.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-3">
          <div className="min-w-0">
            <p className="break-words font-medium">{x.title}</p>
            <p className="break-words text-sm text-muted-foreground">
              {L.assignee}: {x.assigneeName || t.workspace.none} · {L.due}: <DateText iso={x.dueDate} />
              {x.status !== "Completed" && x.dueDate < today && <span className="text-destructive"> · {t.workspace.overdue}</span>}
            </p>
          </div>
          <StatusBadge status={x.status} label={taskStatus[x.status] ?? x.status} />
        </li>
      ))}
    </ul>
  ) : <EmptyState title={L.noTasks} />;

  const updates = data.updates.length ? (
    <ul className="divide-y">
      {data.updates.slice(0, 5).map((a) => (
        <li key={a.id} className="min-w-0 py-3">
          <p className="break-words font-medium">{a.title}</p>
          <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm text-muted-foreground">{a.body}</p>
          <p className="mt-1 text-xs text-muted-foreground"><DateText iso={a.createdAt.slice(0, 10)} /></p>
        </li>
      ))}
    </ul>
  ) : <EmptyState title={L.noUpdates} />;

  return (
    <div className="min-w-0 space-y-5">
      <nav aria-label={L.sections} className="flex min-w-0 flex-wrap items-center gap-1 text-xs text-muted-foreground">
        <Link to={scope("/dashboard") as "/dashboard"} className="hover:text-foreground hover:underline">{L.studentDashboard}</Link>
        <ChevronRight className="h-3 w-3 shrink-0" aria-hidden />
        <span>{L.departmentDashboard}</span>
        <ChevronRight className="h-3 w-3 shrink-0" aria-hidden />
        <span className="min-w-0 break-words font-medium text-foreground">{dept.name}</span>
      </nav>

      <PageHeader title={dept.name} description={`${L.departmentDashboard} · ${assignment.roleTitle}`} icon={Building2} accent="navy" actions={back} />

      {active.length > 1 && (
        <Panel title={L.selectDepartment}>
          <ul className="flex min-w-0 flex-wrap gap-2">
            {active.map((h) => {
              const on = h.id === assignment.id;
              return (
                <li key={h.id} className="min-w-0">
                  <Button asChild variant={on ? "default" : "outline"} className="tap h-auto max-w-full whitespace-normal rounded-full text-left">
                    <Link to={to} search={searchFor(h.departmentId ?? "", "overview")} aria-current={on ? "true" : undefined}>
                      <span className="min-w-0 break-words">{db.departments.find((x) => x.id === h.departmentId)?.name ?? t.workspace.none} · {h.roleTitle}</span>
                    </Link>
                  </Button>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      <nav aria-label={L.sections} className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:px-0">
        {sections.map((s) => (
          <Link key={s} to={to} search={searchFor(dept.id, s)} aria-current={s === section ? "page" : undefined}
            className={cn("tap press inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors",
              s === section ? "border-transparent bg-primary text-primary-foreground shadow-glow" : "bg-card text-foreground hover:bg-muted")}>
            {L.tabs[s]}
          </Link>
        ))}
      </nav>

      {section === "overview" && <>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={L.stats.members} value={data.members.length + data.leaders.length} icon={Users} accent="brand" />
          <StatCard label={L.stats.activities} value={open.filter((x) => x.status === "InProgress").length} icon={Activity} accent="teal" />
          <StatCard label={L.stats.upcoming} value={events.length} icon={CalendarDays} accent="gold" />
          <StatCard label={L.stats.pending} value={open.length} icon={ListChecks} accent="navy" />
        </div>
        <Panel title={L.overview}>
          <p className="break-words text-sm text-muted-foreground">{dept.description || L.noDescription}</p>
          <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Fact label={L.department}>{dept.name}</Fact>
            <Fact label={L.position}>{assignment.roleTitle}</Fact>
            <Fact label={L.head}>{dept.leaderName || t.workspace.none}</Fact>
            <Fact label={L.start}><DateText iso={assignment.since} /></Fact>
            <Fact label={L.expectedEnd}><DateText iso={assignment.expectedEndDate} /></Fact>
            <Fact label={L.status}>{dept.active === false ? t.students.inactive : L.active}</Fact>
          </dl>
        </Panel>
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          <Panel title={L.modules} description={L.backendNote}>
            <ul className="flex min-w-0 flex-wrap gap-2">
              {permissions.map((p) => <li key={p} className="max-w-full break-words rounded-full border bg-background px-3 py-1.5 text-sm">{L.permissionLabels[p] ?? p}</li>)}
            </ul>
          </Panel>
          <Panel title={L.recentUpdates}>{updates}</Panel>
        </div>
      </>}

      {section === "members" && (
        <Panel title={L.stats.members}>
          {data.members.length + data.leaders.length ? (
            <ul className="grid min-w-0 gap-3 md:grid-cols-2">
              {data.leaders.map((h) => (
                <li key={h.id} className="min-w-0 rounded-2xl border bg-background p-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <p className="min-w-0 break-words font-semibold">{studentName(h.studentId)}</p>
                    <StatusBadge label={L.leaderBadge} tone="info" />
                  </div>
                  <p className="break-words text-sm text-muted-foreground">{L.memberRole}: {h.roleTitle}</p>
                  <p className="text-xs text-muted-foreground">{L.start}: <DateText iso={h.since} /></p>
                </li>
              ))}
              {data.members.map((m) => (
                <li key={m.id} className="min-w-0 rounded-2xl border bg-background p-3">
                  <p className="break-words font-semibold">{m.name}</p>
                  <p className="break-words text-sm text-muted-foreground">{L.memberRole}: {m.roleTitle || t.workspace.none}</p>
                  <p className="break-words text-xs text-muted-foreground">{L.phone}: {m.phone || t.workspace.none} · {L.joined}: <DateText iso={m.joinedDate} /></p>
                </li>
              ))}
            </ul>
          ) : <EmptyState title={L.noMembers} />}
        </Panel>
      )}

      {section === "tasks" && <Panel title={L.nav.tasks}>{taskList(data.tasks.slice().sort((a, b) => a.dueDate.localeCompare(b.dueDate)))}</Panel>}

      {section === "schedule" && (
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          <Panel title={L.taskDeadlines}>{open.length ? taskList(open) : <EmptyState title={L.noSchedule} />}</Panel>
          <Panel title={L.schoolEvents}>
            {events.length ? (
              <ul className="divide-y">
                {events.slice(0, 8).map((e) => (
                  <li key={e.id} className="min-w-0 py-3">
                    <p className="break-words font-medium">{e.title}</p>
                    <p className="break-words text-sm text-muted-foreground"><DateText iso={e.startDate} />{e.location && <> · {e.location}</>}</p>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title={L.noSchedule} />}
          </Panel>
        </div>
      )}

      {section === "reports" && (
        <Panel title={L.reportTitle} description={dept.name}>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Fact label={L.stats.members}>{data.members.length + data.leaders.length}</Fact>
            <Fact label={taskStatus["Pending"] ?? ""}>{data.tasks.filter((x) => x.status === "Pending").length}</Fact>
            <Fact label={taskStatus["InProgress"] ?? ""}>{data.tasks.filter((x) => x.status === "InProgress").length}</Fact>
            <Fact label={taskStatus["Completed"] ?? ""}>{done}</Fact>
            <Fact label={L.completion}>{data.tasks.length ? `${Math.round((done / data.tasks.length) * 100)}%` : t.workspace.none}</Fact>
            <Fact label={L.updatesCount}>{data.updates.length}</Fact>
          </dl>
        </Panel>
      )}

      {section === "history" && (
        <Panel title={L.tabs.history} description={L.leadershipHint}>
          <ul className="divide-y">
            {history.map((h) => (
              <li key={h.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-3">
                <div className="min-w-0">
                  <p className="break-words font-medium">{h.roleTitle}</p>
                  <p className="break-words text-sm text-muted-foreground">{db.departments.find((x) => x.id === h.departmentId)?.name ?? t.workspace.none}</p>
                  <p className="break-words text-xs text-muted-foreground">
                    {L.start}: <DateText iso={h.since} />
                    {h.endDate ? <> · {L.end}: <DateText iso={h.endDate} /></> : h.expectedEndDate ? <> · {L.expectedEnd}: <DateText iso={h.expectedEndDate} /></> : null}
                  </p>
                </div>
                <StatusBadge label={statusLabel(h.status)} tone={(h.status ?? "active") === "active" ? "success" : "muted"} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
