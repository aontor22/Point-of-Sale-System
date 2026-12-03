import React from "react";
import StatExpenseCard from "../ui/CardChange";
import { FileText, Users, Calendar, UserCheck, Clock } from "lucide-react";

function AttendanceView({ summary = {} }) {
  const stats = [
    {
      title: "Total Employees",
      amount: String(summary.totalEmployees ?? "—"),
      period: "Matched Staff Members",
      icon: <Users className="h-6 w-6" />,
      tone: "blue",
    },
    {
      title: "Present",
      amount: String(summary.present ?? "—"),
      period: "Includes Late & Half Day",
      icon: <UserCheck className="h-6 w-6" />,
      tone: "green",
    },
    {
      title: "Recorded Absent",
      amount: String(summary.absent ?? "—"),
      period: summary.unrecorded == null ? "Recorded Absence" : `${summary.unrecorded} without attendance record`,
      icon: <FileText className="h-6 w-6" />,
      tone: "red",
    },
    {
      title: "Late",
      amount: String(summary.late ?? "—"),
      period: "Late Arrival",
      icon: <Clock className="h-6 w-6" />,
      tone: "amber",
    },
    {
      title: "On Leave",
      amount: String(summary.onLeave ?? "—"),
      period: "Recorded Leave",
      icon: <Calendar className="h-6 w-6" />,
      tone: "violet",
    },
  ];

  return (
    <div className="flex-1 min-w-0 pb-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-5 gap-4">
        {stats.map((s) => (
          <StatExpenseCard
            key={s.title}
            title={s.title}
            amount={s.amount}
            period={s.period}
            icon={s.icon}
            tone={s.tone}
          />
        ))}
      </div>
    </div>
  );
}

export default AttendanceView;
