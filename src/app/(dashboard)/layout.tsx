"use client";

import React, { useState } from "react";
import Header from "@/components/header/Header";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { RealtimeProvider } from "@/provider/RealtimeProvider";

function Layout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <RealtimeProvider>
      <Header setSidebarOpen={setSidebarOpen} />

      <div className="flex">
        <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

        <main className="w-full lg:ml-0 mt-[100px] p-4 md:p-6 overflow-x-auto bg-[#F7FAF9]">
          {children}
        </main>
      </div>
    </RealtimeProvider>
  );
}

export default Layout;
