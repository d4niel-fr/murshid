import Classroom from "@/components/classroom/Landing";
export const metadata = {
  title: "Murshid for schools",
  description:
    "See class workload, set assignments and return feedback in the teacher portal.",
  alternates: { canonical: "/schools" },
};
export default function Page() {
  return <Classroom path="/schools" />;
}
