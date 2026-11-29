# frozen_string_literal: true

require 'json'
require 'socket'

module SuFlowBridge
  class Router
    def self.dispatch(request)
      id = request['id']
      method = request['method'].to_s
      params = request['params'].is_a?(Hash) ? request['params'] : {}

      result =
        case method
        when 'ping'
          SceneInspector.ping
        when 'inspect_scene'
          SceneInspector.inspect_scene
        when 'set_scene'
          SceneInspector.set_scene(params['scene_name'])
        when 'set_camera'
          SceneInspector.set_camera(params)
        when 'capture_viewport'
          Viewport.capture(params)
        when 'list_entities'
          ModelEditor.list_entities(params)
        when 'modify_entity'
          ModelEditor.modify_entity(params)
        when 'create_massing'
          ModelEditor.create_massing(params)
        when 'execute_ruby'
          ModelEditor.execute_ruby(params)
        when 'undo_last_edit'
          ModelEditor.undo_last_edit
        else
          raise ArgumentError, "Unknown RPC method: #{method}"
        end

      { id: id, ok: true, result: result }
    rescue StandardError => e
      { id: id, ok: false, error: e.message }
    end
  end

  class TcpServer
    attr_reader :port

    POLL_INTERVAL_SECONDS = 0.05

    def initialize(port = 9876)
      @port = port
      @server = nil
      @timer_id = nil
      @running = false
    end

    def running?
      @running
    end

    def start
      return if @running

      @server = TCPServer.new('127.0.0.1', @port)
      @running = true
      @timer_id = UI.start_timer(POLL_INTERVAL_SECONDS, true) { poll_once }
      puts "[SuFlowBridge] Listening on 127.0.0.1:#{@port}"
    end

    def stop
      return unless @running

      UI.stop_timer(@timer_id) if @timer_id
      @timer_id = nil
      @server&.close
      @server = nil
      @running = false
      puts '[SuFlowBridge] Stopped'
    end

    private

    def poll_once
      return unless @running && @server

      client = @server.accept_nonblock
      handle_client(client)
    rescue IO::WaitReadable, Errno::EAGAIN, Errno::EWOULDBLOCK
      # No pending TCP connection in this UI timer tick
    rescue StandardError => e
      puts "[SuFlowBridge] Poll error: #{e.message}"
    end

    def handle_client(client)
      raw_line = client.gets
      return if raw_line.nil? || raw_line.strip.empty?

      request = JSON.parse(raw_line)
      response = Router.dispatch(request)
      client.puts(JSON.generate(response))
    rescue JSON::ParserError => e
      client.puts(JSON.generate({ id: nil, ok: false, error: "Invalid JSON: #{e.message}" }))
    rescue StandardError => e
      client.puts(JSON.generate({ id: nil, ok: false, error: e.message }))
    ensure
      client&.close
    end
  end
end
