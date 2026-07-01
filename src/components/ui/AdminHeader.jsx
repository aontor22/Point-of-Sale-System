import React from "react";

const AdminHeader = ({ name, order, orderLabel = "Today" }) => {
    return (
        <div className="text-center mb-5">
            <h2 className="text-4xl font-bold">Welcome {name}</h2>
            <p>
                You have{" "}
                <span className="text-blue-500 font-bold">{order}</span>{" "}
                Orders, {orderLabel}.
            </p>
        </div>
    );
};

export default AdminHeader;
