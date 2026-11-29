# frozen_string_literal: true

require 'sketchup.rb'
require 'json'
require 'socket'
require 'fileutils'

require_relative 'scene_inspector'
require_relative 'viewport'
require_relative 'model_editor'
require_relative 'server'

module SuFlowBridge
  DEFAULT_PORT = 9876

  class << self
    def server
      @server ||= TcpServer.new(DEFAULT_PORT)
    end

    def start_bridge(port = DEFAULT_PORT)
      @server = TcpServer.new(port) unless @server && @server.port == port
      @server.start
    end

    def stop_bridge
      @server&.stop
    end

    def status_message
      if @server&.running?
        "SketchUp Flow Render Bridge is RUNNING on 127.0.0.1:#{@server.port}"
      else
        'SketchUp Flow Render Bridge is STOPPED'
      end
    end
  end

  unless file_loaded?(__FILE__)
    submenu = UI.menu('Plugins').add_submenu('Flow Render Bridge')
    submenu.add_item('Start Bridge (127.0.0.1:9876)') do
      begin
        SuFlowBridge.start_bridge(DEFAULT_PORT)
        UI.messagebox(SuFlowBridge.status_message)
      rescue StandardError => e
        UI.messagebox("Failed to start Flow Render Bridge: #{e.message}")
      end
    end

    submenu.add_item('Stop Bridge') do
      SuFlowBridge.stop_bridge
      UI.messagebox(SuFlowBridge.status_message)
    end

    submenu.add_item('Bridge Status') do
      UI.messagebox(SuFlowBridge.status_message)
    end

    # Auto-start bridge safely when SketchUp loads
    begin
      SuFlowBridge.start_bridge(DEFAULT_PORT)
    rescue StandardError => e
      puts "[SuFlowBridge] Auto-start skipped: #{e.message}"
    end

    file_loaded(__FILE__)
  end
end
