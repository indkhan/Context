"use client";

import type React from "react";
import { createContext, useContext, useMemo, useState } from "react";
import type { MessagePart } from "@/lib/types";

type DataStreamContextValue = {
  dataStream: MessagePart[];
  setDataStream: React.Dispatch<
    React.SetStateAction<MessagePart[]>
  >;
};

const DataStreamContext = createContext<DataStreamContextValue | null>(null);

export function DataStreamProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [dataStream, setDataStream] = useState<MessagePart[]>([]);

  const value = useMemo(() => ({ dataStream, setDataStream }), [dataStream]);

  return (
    <DataStreamContext.Provider value={value}>
      {children}
    </DataStreamContext.Provider>
  );
}

export function useDataStream() {
  const context = useContext(DataStreamContext);
  if (!context) {
    throw new Error("useDataStream must be used within a DataStreamProvider");
  }
  return context;
}
