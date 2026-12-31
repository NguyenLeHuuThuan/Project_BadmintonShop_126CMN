import React from "react";
import Header from "../../components/common/Customer/CustomerProductHeader";
import Footer from "../../components/common/Customer/CustomerProductFooter";
import ChatbotWidget from "../../components/chatbot/ChatbotWidget";

export default function CustomerLayout({ children, account, cartQuantity }) {
    return (
        <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
            <Header account={account} cartQuantity={cartQuantity} />
            <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-8">
                {children}
            </main>
            <Footer />
            <ChatbotWidget
                key={account !== undefined ? (account?.id ?? "guest") : "self"}
                account={account}
            />
        </div>
    );
}
