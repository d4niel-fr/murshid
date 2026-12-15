import Classroom from "@/components/classroom/Landing";
export const metadata = {
  title: "Student and teacher demos",
  description:
    "Try Murshid from a student, teacher or school administrator’s perspective.",
  alternates: { canonical: "/demo" },
};
export default function Page() {
  return <Classroom path="/demo" />;
}
