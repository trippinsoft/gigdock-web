import WorkCosts from "../expenses/WorkCosts";

export default function MileagePage(props: Pick<Parameters<typeof WorkCosts>[0], "searchParams">) {
  return <WorkCosts {...props} kind="mileage" />;
}
