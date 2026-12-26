import React from "react";
import Header from "../../components/common/Customer/CustomerProductHeader";
import Footer from "../../components/common/Customer/CustomerProductFooter";

export default function CustomerLayout({ children }) {
    return (
        <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
            <Header />
            <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-8">
                {children}
            </main>
            <Footer />
        </div>
    );
}