import React from "react";
import { Dot } from "lucide-react";

export default function PromoStatusBadge({ active }) {
  return (
    <div
      className={`flex h-5.5 w-20 items-center rounded-lg text-center text-white ${
        active ? "bg-green-600" : "bg-red-600"
      }`}
    >
      <Dot className="-ml-2 -mr-3" size={40} />
      {active ? "Active" : "Inactive"}
    </div>
  );
}
