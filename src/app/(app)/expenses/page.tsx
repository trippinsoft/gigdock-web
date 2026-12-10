import WorkCosts from "./WorkCosts";

export default function ExpensesPage(props: Pick<Parameters<typeof WorkCosts>[0], "searchParams">) {
  return <WorkCosts {...props} kind="expenses" />;
}
